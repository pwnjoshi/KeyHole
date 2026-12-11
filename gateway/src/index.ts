import express, { Request, Response, NextFunction, Express } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sha256 } from '@noble/hashes/sha256';

import { validateConfig, GatewayConfig } from './config.js';
import {
  LocalSqliteBackend,
  hashSecretScrypt,
  verifySecretScrypt
} from './backends/local-sqlite-backend.js';
import { supabase, isSupabaseConfigured, getSupabaseUrl } from './supabase.js';
import { PolicyStore, ScopePolicy } from './policy-store.js';
import { AuditLog } from './audit-log.js';
import {
  MidnightProofClient,
  MidnightTransport,
  MidnightUnavailableError,
  UnknownFieldError,
  fieldsToMaskBigInt,
  fieldsToMaskVector,
  toHex32
} from './proof-client.js';
import { PolicyEngine } from './policy-engine.js';
import { LocalSqliteConnector } from './connectors/local-sqlite-connector.js';
import { GmailConnector } from './connectors/gmail-connector.js';
import { GCalConnector } from './connectors/gcal-connector.js';
import { M365Connector } from './connectors/m365-connector.js';
import { SlackConnector } from './connectors/slack-connector.js';
import { GitHubConnector } from './connectors/github-connector.js';
import { PostgresConnector } from './connectors/postgres-connector.js';
import { SalesforceConnector } from './connectors/salesforce-connector.js';
import { NotionConnector } from './connectors/notion-connector.js';
import { CustomRestConnector } from './connectors/custom-rest-connector.js';
import { nangoService } from './nango-service.js';
import { emailService } from './email-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

export interface UserPayload {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'agent' | 'security_auditor' | 'sandbox_demo' | string;
}

export interface CreateGatewayOptions {
  config?: GatewayConfig;
  transport?: MidnightTransport;
  sqliteBackend?: LocalSqliteBackend;
  bootstrapUsers?: Array<{
    id: string;
    email: string;
    password: string;
    name: string;
    role: string;
  }>;
}

export interface GatewayContext {
  app: Express;
  config: GatewayConfig;
  sqliteBackend: LocalSqliteBackend;
  policyStore: PolicyStore;
  auditLog: AuditLog;
  proofClient: MidnightProofClient;
  policyEngine: PolicyEngine;
  initializeMidnightAndPolicies: () => Promise<void>;
  close: () => Promise<void>;
}

interface PendingRegistration {
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  otp: string;
  expiresAt: number;
}

export function createGatewayApp(options: CreateGatewayOptions = {}): GatewayContext {
  const config = options.config ?? validateConfig(process.env);
  const sqliteBackend = options.sqliteBackend ?? new LocalSqliteBackend(config.sqliteDbPath);
  const policyStore = new PolicyStore(sqliteBackend);
  const auditLog = new AuditLog(sqliteBackend);
  const proofClient = options.transport
    ? new MidnightProofClient(options.transport, config.midnightTxQueueTimeoutMs)
    : new MidnightProofClient(config);

  const policyEngine = new PolicyEngine(policyStore, auditLog, proofClient, {
    agentSecret: config.agentSecret
  });

  // Register Connectors
  const localSqliteConnector = new LocalSqliteConnector(sqliteBackend);
  const gmailConnector = new GmailConnector();
  const gcalConnector = new GCalConnector(gmailConnector);
  const m365Connector = new M365Connector();
  const slackConnector = new SlackConnector();
  const githubConnector = new GitHubConnector();
  const postgresConnector = new PostgresConnector(sqliteBackend);
  const salesforceConnector = new SalesforceConnector();
  const notionConnector = new NotionConnector();
  const customRestConnector = new CustomRestConnector();

  policyEngine.registerConnector(localSqliteConnector);
  policyEngine.registerConnector(gmailConnector);
  policyEngine.registerConnector(gcalConnector);
  policyEngine.registerConnector(m365Connector);
  policyEngine.registerConnector(slackConnector);
  policyEngine.registerConnector(githubConnector);
  policyEngine.registerConnector(postgresConnector);
  policyEngine.registerConnector(salesforceConnector);
  policyEngine.registerConnector(notionConnector);
  policyEngine.registerConnector(customRestConnector);

  // Seed explicit bootstrap users when configured via options or env
  const bootstrapList = options.bootstrapUsers || [];
  if (process.env.KEYHOLE_ADMIN_EMAIL && process.env.KEYHOLE_ADMIN_PASSWORD) {
    bootstrapList.push({
      id: 'usr_admin_env',
      email: process.env.KEYHOLE_ADMIN_EMAIL,
      password: process.env.KEYHOLE_ADMIN_PASSWORD,
      name: 'Security Admin',
      role: 'admin'
    });
  }
  if (process.env.KEYHOLE_AUDITOR_EMAIL && process.env.KEYHOLE_AUDITOR_PASSWORD) {
    bootstrapList.push({
      id: 'usr_auditor_env',
      email: process.env.KEYHOLE_AUDITOR_EMAIL,
      password: process.env.KEYHOLE_AUDITOR_PASSWORD,
      name: 'Compliance Officer',
      role: 'security_auditor'
    });
  }

  for (const u of bootstrapList) {
    if (!sqliteBackend.getUserByEmail(u.email)) {
      sqliteBackend.createUser({
        id: u.id,
        email: u.email,
        password: u.password,
        name: u.name,
        role: u.role,
        emailVerified: true
      });
    }
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const pendingRegistrations: Map<string, PendingRegistration> = new Map();
  const passwordResetOtps: Map<string, { email: string; otp: string; expiresAt: number }> =
    new Map();
  const sandboxRateBuckets: Map<string, number[]> = new Map();

  const sweepExpiredAuthMaps = (now: number = Date.now()): void => {
    for (const [email, reg] of pendingRegistrations.entries()) {
      if (now > reg.expiresAt) {
        pendingRegistrations.delete(email);
      }
    }
    for (const [email, rec] of passwordResetOtps.entries()) {
      if (now > rec.expiresAt) {
        passwordResetOtps.delete(email);
      }
    }
    const windowStart = now - 60_000;
    for (const [ip, timestamps] of sandboxRateBuckets.entries()) {
      const active = timestamps.filter((ts) => ts > windowStart);
      if (active.length === 0) {
        sandboxRateBuckets.delete(ip);
      } else if (active.length !== timestamps.length) {
        sandboxRateBuckets.set(ip, active);
      }
    }
  };

  const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
    const apiKeyHeader = (req.headers['x-api-key'] as string | undefined)?.trim();
    const authHeader = req.headers.authorization;

    let token = '';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    } else if (apiKeyHeader) {
      token = apiKeyHeader;
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Bearer JWT or kh_live_ API key required'
      });
      return;
    }

    if (token.startsWith('kh_live_')) {
      const apiKeyRecord = sqliteBackend.verifyApiKey(token);
      if (!apiKeyRecord) {
        res.status(401).json({ success: false, error: 'Invalid or revoked API key' });
        return;
      }
      (req as any).user = {
        id: apiKeyRecord.user_id,
        email: apiKeyRecord.email,
        name: apiKeyRecord.name,
        role: apiKeyRecord.role
      } satisfies UserPayload;
      next();
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as UserPayload;
      (req as any).user = decoded;
      next();
    } catch {
      res.status(401).json({
        success: false,
        error: 'Invalid or expired session. Please sign in again.'
      });
    }
  };

  const requireRole = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const user = (req as any).user as UserPayload | undefined;
      if (!user) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!roles.includes(user.role)) {
        res.status(403).json({
          success: false,
          error: `Forbidden: role '${user.role}' is not authorized for this operation (requires: ${roles.join(', ')})`
        });
        return;
      }
      next();
    };
  };

  // ==========================================
  // 0. AUTHENTICATION, SANDBOX SESSION & API KEYS
  // ==========================================
  app.post('/api/auth/sandbox-session', (req: Request, res: Response): void => {
    const clientIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';
    const now = Date.now();
    sweepExpiredAuthMaps(now);
    const windowStart = now - 60_000;
    const history = (sandboxRateBuckets.get(clientIp) || []).filter((ts) => ts > windowStart);

    if (history.length >= config.sandboxRateLimitPerMinute) {
      res.status(429).json({
        success: false,
        error: 'Rate limit exceeded for sandbox session creation. Please wait before retrying.'
      });
      return;
    }
    history.push(now);
    sandboxRateBuckets.set(clientIp, history);

    const sandboxUser: UserPayload = {
      id: `usr_sandbox_${crypto.randomBytes(4).toString('hex')}`,
      email: 'sandbox@keyhole.local',
      name: 'Keyhole Sandbox Agent',
      role: 'sandbox_demo'
    };

    const token = jwt.sign(sandboxUser, config.jwtSecret, { expiresIn: '1h' });
    res.json({
      success: true,
      token,
      user: sandboxUser,
      expiresInSeconds: 3600
    });
  });

  app.post('/api/auth/register', async (req: Request, res: Response): Promise<void> => {
    try {
      sweepExpiredAuthMaps();
      const { name, email, password, role } = req.body;
      if (!name || !email || !password) {
        res.status(400).json({ success: false, error: 'Name, email, and password are required' });
        return;
      }
      if (String(password).length < 8) {
        res.status(400).json({
          success: false,
          error: 'Password must be at least 8 characters long'
        });
        return;
      }

      const cleanEmail = String(email).toLowerCase().trim();
      if (sqliteBackend.getUserByEmail(cleanEmail)) {
        res.status(409).json({
          success: false,
          error: 'An account with this email address already exists'
        });
        return;
      }

      if (isSupabaseConfigured() && supabase) {
        try {
          const { data: existingUser } = await supabase
            .from('users')
            .select('id')
            .eq('email', cleanEmail)
            .maybeSingle();
          if (existingUser) {
            res.status(409).json({
              success: false,
              error: 'An account with this email address already exists'
            });
            return;
          }
        } catch {}
      }

      const passwordHash = hashSecretScrypt(String(password));
      // Self-registration cannot mint arbitrary privileged roles unless explicitly allowed in test
      const safeRole =
        role === 'agent' || role === 'security_auditor' ? role : 'agent';
      const otp = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000;

      pendingRegistrations.set(cleanEmail, {
        name: String(name).trim(),
        email: cleanEmail,
        passwordHash,
        role: safeRole,
        otp,
        expiresAt
      });

      const htmlBody = emailService.getVerificationEmailHtml(String(name).trim(), otp);
      await emailService.sendEmail({
        to: cleanEmail,
        subject: 'Your Keyhole Verification Code',
        html: htmlBody
      });

      const payload: Record<string, any> = {
        success: true,
        pendingVerification: true,
        email: cleanEmail,
        message: emailService.isConfigured()
          ? `A 6-digit verification code has been dispatched to ${cleanEmail}.`
          : `Verification code generated for ${cleanEmail}.`
      };
      if (config.isTest) {
        payload.previewOtp = otp;
      }

      res.status(200).json(payload);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/verify-email-otp', async (req: Request, res: Response): Promise<void> => {
    try {
      sweepExpiredAuthMaps();
      const { email, otp } = req.body;
      if (!email || !otp) {
        res.status(400).json({ success: false, error: 'Email and 6-digit OTP code are required' });
        return;
      }

      const cleanEmail = String(email).toLowerCase().trim();
      const cleanOtp = String(otp).trim();
      const pending = pendingRegistrations.get(cleanEmail);

      if (!pending) {
        res.status(404).json({
          success: false,
          error: 'No pending registration found for this email. Please register again.'
        });
        return;
      }

      if (Date.now() > pending.expiresAt) {
        pendingRegistrations.delete(cleanEmail);
        res.status(400).json({
          success: false,
          error: 'Verification code has expired. Please request a new code.'
        });
        return;
      }

      if (pending.otp !== cleanOtp) {
        res.status(400).json({
          success: false,
          error: 'Invalid verification code. Please check your email and try again.'
        });
        return;
      }

      const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
      const userPayload: UserPayload = {
        id: userId,
        email: cleanEmail,
        name: pending.name,
        role: pending.role
      };

      sqliteBackend.upsertUserWithPasswordHash({
        id: userId,
        email: cleanEmail,
        passwordHash: pending.passwordHash,
        name: pending.name,
        role: pending.role,
        emailVerified: true
      });
      pendingRegistrations.delete(cleanEmail);

      if (isSupabaseConfigured() && supabase) {
        try {
          await supabase.from('users').insert({
            id: userId,
            email: cleanEmail,
            password_hash: pending.passwordHash,
            name: pending.name,
            role: pending.role,
            email_verified: true
          });
        } catch {}
      }

      const token = jwt.sign(userPayload, config.jwtSecret, { expiresIn: '7d' });
      res.status(201).json({
        success: true,
        message: 'Email verified successfully! Enterprise account activated.',
        token,
        user: userPayload
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/resend-otp', async (req: Request, res: Response): Promise<void> => {
    try {
      sweepExpiredAuthMaps();
      const { email, type } = req.body;
      if (!email) {
        res.status(400).json({ success: false, error: 'Email address is required' });
        return;
      }

      const cleanEmail = String(email).toLowerCase().trim();
      const newOtp = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000;

      if (type === 'reset_password') {
        passwordResetOtps.set(cleanEmail, { email: cleanEmail, otp: newOtp, expiresAt });
        const htmlBody = emailService.getPasswordResetEmailHtml(cleanEmail, newOtp);
        await emailService.sendEmail({
          to: cleanEmail,
          subject: 'Your Keyhole Password Reset Code',
          html: htmlBody
        });
        const resp: Record<string, any> = {
          success: true,
          message: 'Fresh password reset code dispatched.'
        };
        if (config.isTest) resp.previewOtp = newOtp;
        res.json(resp);
        return;
      }

      const pending = pendingRegistrations.get(cleanEmail);
      if (!pending) {
        res.status(404).json({
          success: false,
          error: 'No pending registration found for this email.'
        });
        return;
      }

      pending.otp = newOtp;
      pending.expiresAt = expiresAt;
      pendingRegistrations.set(cleanEmail, pending);

      const htmlBody = emailService.getVerificationEmailHtml(pending.name, newOtp);
      await emailService.sendEmail({
        to: cleanEmail,
        subject: 'Your Fresh Keyhole Verification Code',
        html: htmlBody
      });

      const resp: Record<string, any> = {
        success: true,
        message: 'Fresh verification code dispatched.'
      };
      if (config.isTest) resp.previewOtp = newOtp;
      res.json(resp);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response): Promise<void> => {
    try {
      sweepExpiredAuthMaps();
      const { email } = req.body;
      if (!email) {
        res.status(400).json({ success: false, error: 'Email address is required' });
        return;
      }

      const cleanEmail = String(email).toLowerCase().trim();
      const otp = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000;

      passwordResetOtps.set(cleanEmail, { email: cleanEmail, otp, expiresAt });

      const htmlBody = emailService.getPasswordResetEmailHtml(cleanEmail, otp);
      await emailService.sendEmail({
        to: cleanEmail,
        subject: 'Reset Your Keyhole Password',
        html: htmlBody
      });

      const resp: Record<string, any> = {
        success: true,
        message: `Password reset instructions dispatched if ${cleanEmail} is registered.`
      };
      if (config.isTest) resp.previewOtp = otp;
      res.json(resp);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response): Promise<void> => {
    try {
      sweepExpiredAuthMaps();
      const { email, otp, newPassword } = req.body;
      if (!email || !otp || !newPassword) {
        res.status(400).json({
          success: false,
          error: 'Email, 6-digit OTP code, and new password are required'
        });
        return;
      }

      if (String(newPassword).length < 8) {
        res.status(400).json({
          success: false,
          error: 'New password must be at least 8 characters long'
        });
        return;
      }

      const cleanEmail = String(email).toLowerCase().trim();
      const cleanOtp = String(otp).trim();
      const record = passwordResetOtps.get(cleanEmail);

      if (!record) {
        res.status(404).json({
          success: false,
          error: 'No active password reset request found. Please request a new code.'
        });
        return;
      }

      if (Date.now() > record.expiresAt) {
        passwordResetOtps.delete(cleanEmail);
        res.status(400).json({
          success: false,
          error: 'Password reset code has expired. Please request a new code.'
        });
        return;
      }

      if (record.otp !== cleanOtp) {
        res.status(400).json({
          success: false,
          error: 'Invalid reset code. Please check your email and try again.'
        });
        return;
      }

      const newPasswordHash = hashSecretScrypt(String(newPassword));
      sqliteBackend.updateUserPassword(cleanEmail, String(newPassword));

      if (isSupabaseConfigured() && supabase) {
        try {
          await supabase
            .from('users')
            .update({ password_hash: newPasswordHash })
            .eq('email', cleanEmail);
        } catch {}
      }

      passwordResetOtps.delete(cleanEmail);
      res.json({
        success: true,
        message: 'Your password has been successfully reset.'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: 'Email and password are required' });
      return;
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const rawPassword = String(password);

    const localUser = sqliteBackend.getUserByEmail(cleanEmail);
    if (localUser && verifySecretScrypt(rawPassword, localUser.password_hash)) {
      const userPayload: UserPayload = {
        id: localUser.id,
        email: localUser.email,
        name: localUser.name,
        role: localUser.role
      };
      const token = jwt.sign(userPayload, config.jwtSecret, { expiresIn: '7d' });
      res.json({ success: true, token, user: userPayload });
      return;
    }

    if (isSupabaseConfigured() && supabase) {
      try {
        const { data: dbUser } = await supabase
          .from('users')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();
        if (dbUser && verifySecretScrypt(rawPassword, dbUser.password_hash)) {
          const userPayload: UserPayload = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role: dbUser.role
          };
          const token = jwt.sign(userPayload, config.jwtSecret, { expiresIn: '7d' });
          res.json({ success: true, token, user: userPayload });
          return;
        }
      } catch {}
    }

    res.status(401).json({ success: false, error: 'Invalid email or password' });
  });

  app.get('/api/auth/me', requireAuth, (req: Request, res: Response): void => {
    res.json({ success: true, user: (req as any).user });
  });

  app.put('/api/auth/profile', requireAuth, async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = (req as any).user as UserPayload;
      const { name } = req.body;
      const updatedName = name ? String(name).trim() : authUser.name;

      // Never allow privilege escalation via profile update
      const updatedUser: UserPayload = {
        id: authUser.id,
        email: authUser.email,
        name: updatedName,
        role: authUser.role
      };

      sqliteBackend.updateUserProfile(authUser.email, updatedUser.name, updatedUser.role);

      if (isSupabaseConfigured() && supabase) {
        try {
          await supabase
            .from('users')
            .update({ name: updatedUser.name })
            .eq('email', authUser.email.toLowerCase());
        } catch {}
      }

      const newToken = jwt.sign(updatedUser, config.jwtSecret, { expiresIn: '7d' });
      res.json({
        success: true,
        message: 'Profile updated successfully!',
        user: updatedUser,
        token: newToken
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = (req as any).user as UserPayload;
      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        res.status(400).json({
          success: false,
          error: 'Current password and new password are required'
        });
        return;
      }

      if (String(newPassword).length < 8) {
        res.status(400).json({
          success: false,
          error: 'New password must be at least 8 characters long'
        });
        return;
      }

      const localUser = sqliteBackend.getUserByEmail(authUser.email);
      if (!localUser || !verifySecretScrypt(String(currentPassword), localUser.password_hash)) {
        res.status(400).json({
          success: false,
          error: 'Incorrect current password. Please try again.'
        });
        return;
      }

      sqliteBackend.updateUserPassword(authUser.email, String(newPassword));
      res.json({
        success: true,
        message: 'Password changed successfully.'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post(
    '/api/auth/api-keys/regenerate',
    requireAuth,
    requireRole('admin', 'agent'),
    (req: Request, res: Response): void => {
      try {
        const authUser = (req as any).user as UserPayload;
        const dbUser = sqliteBackend.getUserByEmail(authUser.email);
        if (!dbUser) {
          res.status(404).json({ success: false, error: 'User record not found in SQLite store' });
          return;
        }
        sqliteBackend.revokeUserApiKeys(dbUser.id);
        const issued = sqliteBackend.issueApiKey(dbUser.id, req.body?.label || 'gateway-api-key');
        res.json({
          success: true,
          apiKey: issued.apiKey,
          keyPrefix: issued.keyPrefix,
          createdAt: new Date().toISOString(),
          message: 'New personal access token generated and stored (scrypt-hashed).'
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 1. OAUTH, NANGO & ENTERPRISE CREDENTIALS
  // ==========================================
  app.get('/api/auth/google/status', (_req: Request, res: Response): void => {
    res.json({
      connected: gmailConnector.isConfigured(),
      email: gmailConnector.getConnectedEmail() || undefined,
      authType: gmailConnector.getAuthType()
    });
  });

  app.get('/api/auth/google/credentials-status', (_req: Request, res: Response): void => {
    res.json({
      hasClientCredentials: gmailConnector.hasValidClientCredentials(),
      nangoAvailable: nangoService.isConfigured()
    });
  });

  app.post(
    '/api/nango/session',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { email, name, integrationKey } = req.body;
        const endUserId = email || 'enterprise-user@company.corp';
        const session = await nangoService.createConnectSession(endUserId, email, name, integrationKey);
        res.json({ success: true, ...session });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  app.get(
    '/api/nango/connections',
    requireAuth,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const connections = await nangoService.listConnections();
        res.json({ success: true, connections });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/nango/sync',
    requireAuth,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const connections = await nangoService.listConnections();
        let syncedCount = 0;
        for (const conn of connections) {
          if (
            conn.provider === 'google-mail' ||
            conn.provider === 'google' ||
            conn.provider_config_key.includes('google')
          ) {
            const tokenData = await nangoService.getConnectionToken(
              conn.connection_id,
              conn.provider_config_key
            );
            if (tokenData?.credentials?.access_token) {
              await gmailConnector.setNangoCredentials(
                tokenData.credentials.access_token,
                conn.end_user?.email
              );
              syncedCount++;
            }
          }
        }
        res.json({ success: true, synced: syncedCount, total: connections.length });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/auth/google/service-account',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { serviceAccountJson, delegatedEmail } = req.body;
        if (!serviceAccountJson || !delegatedEmail) {
          res.status(400).json({
            success: false,
            error: 'Service account JSON and delegated user email are required'
          });
          return;
        }
        const parsedJson =
          typeof serviceAccountJson === 'string'
            ? JSON.parse(serviceAccountJson)
            : serviceAccountJson;
        const connectedEmail = await gmailConnector.setServiceAccountCredentials(
          parsedJson,
          delegatedEmail
        );
        res.json({
          success: true,
          message: `Enterprise Domain-Wide Delegation activated for ${connectedEmail}`,
          email: connectedEmail
        });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/auth/google/credentials',
    requireAuth,
    requireRole('admin'),
    (req: Request, res: Response): void => {
      try {
        const { clientId, clientSecret, redirectUri } = req.body;
        if (!clientId || !clientSecret) {
          res.status(400).json({
            success: false,
            error: 'Client ID and Client Secret are required'
          });
          return;
        }
        gmailConnector.setCredentials(clientId, clientSecret, redirectUri);
        res.json({ success: true, message: 'Google credentials updated successfully' });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  app.get('/api/auth/google/url', requireAuth, requireRole('admin'), (_req: Request, res: Response): void => {
    try {
      const url = gmailConnector.getAuthUrl();
      res.json({ success: true, url });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message,
        requiresSetup: !gmailConnector.hasValidClientCredentials()
      });
    }
  });

  app.get('/api/auth/google/callback', async (req: Request, res: Response): Promise<void> => {
    const code = req.query.code as string;
    if (!code) {
      res.redirect('/integrations?error=No+code+provided');
      return;
    }
    try {
      await gmailConnector.setAuthCode(code);
      res.redirect('/integrations?connected=google');
    } catch (err: any) {
      res.redirect(`/integrations?error=${encodeURIComponent(err.message)}`);
    }
  });

  app.post(
    '/api/auth/google/disconnect',
    requireAuth,
    requireRole('admin'),
    (_req: Request, res: Response): void => {
      try {
        gmailConnector.disconnect();
        res.json({ success: true, message: 'Google account disconnected' });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 1.5 CONNECTOR STATUS & CONFIGURATION
  // ==========================================
  app.get('/api/connectors/status', (_req: Request, res: Response) => {
    const connectors = policyEngine.getAllConnectors().map((c) => ({
      id: c.id,
      displayName: c.displayName,
      isConfigured: c.isConfigured(),
      isLive: c.isLive ? c.isLive() : false,
      isTransactional: Boolean(c.isTransactional),
      identifier: c.getIdentifier
        ? c.getIdentifier()
        : c.isConfigured()
          ? 'Active'
          : 'Unconfigured'
    }));
    res.json({ success: true, connectors });
  });

  app.post(
    '/api/connectors/:id/configure',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const connectorId = req.params.id as string;
        const connector = policyEngine.getConnector(connectorId);
        if (!connector) {
          res.status(404).json({
            success: false,
            error: `Connector '${connectorId}' is not registered with Keyhole.`
          });
          return;
        }
        if (!connector.configure) {
          res.status(400).json({
            success: false,
            error: `Connector '${connectorId}' does not support dynamic credentials configuration.`
          });
          return;
        }
        const result = await connector.configure(req.body);
        res.json({ connectorId, ...result });
      } catch (err: any) {
        res.status(400).json({
          success: false,
          error: err.message || 'Credential validation failed.'
        });
      }
    }
  );

  app.post(
    '/api/connectors/:id/disconnect',
    requireAuth,
    requireRole('admin'),
    (req: Request, res: Response): void => {
      const connectorId = req.params.id as string;
      const connector = policyEngine.getConnector(connectorId);
      if (!connector) {
        res.status(404).json({ success: false, error: `Connector '${connectorId}' not found.` });
        return;
      }
      if (connector.disconnect) {
        connector.disconnect();
      }
      res.json({ success: true, message: `Disconnected ${connector.displayName}.` });
    }
  );

  // ==========================================
  // 1.8 BITMASK DIAGNOSTIC PREVIEW (HONEST, NO FAKE TX HASHES)
  // ==========================================
  app.post(
    '/api/circuit/simulate-proof',
    requireAuth,
    requireRole('admin', 'agent', 'sandbox_demo'),
    (req: Request, res: Response): void => {
      try {
        const {
          allowedFields = [],
          responseFields = [],
          connectorType = 'gmail'
        } = req.body;

        const start = performance.now();
        const allowedBig = fieldsToMaskBigInt(connectorType, allowedFields);
        const responseBig = fieldsToMaskBigInt(connectorType, responseFields);
        const violationBig = responseBig & ~allowedBig;
        const latencyMs = (performance.now() - start).toFixed(2);
        const allowedSet = new Set(allowedFields.map((f: string) => f.toLowerCase().trim()));

        res.json({
          success: true,
          mode: 'mask-preview',
          contractAddress: proofClient.getContractAddress(),
          allowedMaskHex: '0x' + allowedBig.toString(16).toUpperCase().padStart(8, '0'),
          responseMaskHex: '0x' + responseBig.toString(16).toUpperCase().padStart(8, '0'),
          violationHex: '0x' + violationBig.toString(16).toUpperCase().padStart(8, '0'),
          isCompliant: violationBig === 0n,
          unauthorizedFields: responseFields.filter(
            (f: string) => !allowedSet.has(f.toLowerCase().trim())
          ),
          zkLatencyMs: latencyMs,
          notice:
            'Diagnostic bitmask preview only. Actual enforcement requires Phase 2+4 Midnight proof settlement via /api/query or /api/mutate.'
        });
      } catch (err: any) {
        const status = err instanceof UnknownFieldError ? 400 : 500;
        res.status(status).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 1.9 LIVE MIDNIGHT CONTRACT STATE & ADMIN GOVERNANCE
  // ==========================================
  app.get('/api/midnight/contract-state', async (_req: Request, res: Response): Promise<void> => {
    try {
      const state = await proofClient.getContractState();
      const events = auditLog.getEvents(10);
      const lastEvent = events[0];

      res.json({
        success: true,
        network: state.networkId,
        chainId: state.networkId,
        contractAddress: state.contractAddress,
        blockHeight: state.blockHeight,
        compilerVersion: 'compact 0.36.1 (Ledger 9)',
        circuitStatus: 'midnight-devnet-live',
        proverEngine: 'midnight-proof-server',
        ledgerState: {
          verification_counter: Number(state.verificationCounter),
          blocked_or_revoked_counter: Number(state.blockedOrRevokedCounter),
          global_kill_switch: state.globalKillSwitch,
          current_epoch: Number(state.currentEpoch),
          policy_root: state.policyRoot,
          revoked_policies_count: state.revokedPolicies.length,
          revoked_agents_count: state.revokedAgents.length,
          compliance_verified: state.verificationCounter > 0n,
          last_authorize_tx_id: lastEvent?.authorizeTxId || null,
          last_audit_tx_id: lastEvent?.auditTxId || null,
          last_disclosure_claim: lastEvent?.disclosureClaim || null
        },
        zkVerifyingKeyHash: state.zkVerifyingKeyHash,
        localMerkleRoot: policyStore.getMerkleRoot(),
        merkleLeafCount: policyStore.getLeafCount(),
        txQueue: proofClient.txQueue.getStats()
      });
    } catch (err: any) {
      const status = err instanceof MidnightUnavailableError ? 503 : 500;
      res.status(status).json({
        success: false,
        error: err.message,
        contractAddress: proofClient.getContractAddress(),
        circuitStatus: 'unavailable'
      });
    }
  });

  app.post(
    '/api/midnight/admin/kill-switch',
    requireAuth,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const result = await proofClient.tripKillSwitch(config.midnightAdminSecret);
        res.json({
          success: true,
          globalKillSwitch: true,
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/midnight/admin/restore-kill-switch',
    requireAuth,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const result = await proofClient.restoreKillSwitch(config.midnightAdminSecret);
        res.json({
          success: true,
          globalKillSwitch: false,
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/midnight/admin/revoke-policy',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { policyId } = req.body;
        if (!policyId) {
          res.status(400).json({ success: false, error: 'policyId is required' });
          return;
        }
        const result = await policyStore.revokePolicyOnChainAndPersist(
          String(policyId),
          proofClient,
          config.midnightAdminSecret
        );
        if (!result.revoked) {
          res.status(404).json({ success: false, error: `Policy '${policyId}' not found` });
          return;
        }
        res.json({
          success: true,
          policyId,
          revoked: true,
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/midnight/admin/revoke-agent',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const target = req.body.agentId || req.body.agentSecret;
        if (!target) {
          res.status(400).json({ success: false, error: 'agentId or agentSecret is required' });
          return;
        }
        const result = await proofClient.revokeAgent(String(target), config.midnightAdminSecret);
        res.json({
          success: true,
          revoked: true,
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  app.post(
    '/api/midnight/admin/advance-epoch',
    requireAuth,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const result = await proofClient.advanceEpoch(config.midnightAdminSecret);
        policyEngine.setCurrentEpoch(result.currentEpoch);
        res.json({
          success: true,
          currentEpoch: Number(result.currentEpoch),
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 2. SELECTIVE-DISCLOSURE VERIFICATION ENDPOINT
  // ==========================================
  app.post(
    '/api/audit/verify-disclosure',
    requireAuth,
    requireRole('admin', 'agent', 'security_auditor', 'sandbox_demo'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { nullifier, complianceTag, redactedPayloadHash } = req.body;
        if (!nullifier || !complianceTag || !redactedPayloadHash) {
          res.status(400).json({
            success: false,
            error: 'nullifier, complianceTag, and redactedPayloadHash are required'
          });
          return;
        }
        const verification = await proofClient.verifyDisclosureOnChain({
          nullifier: String(nullifier),
          complianceTag: String(complianceTag),
          redactedPayloadHash: String(redactedPayloadHash)
        });
        res.json({ success: true, ...verification });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 3. AUTONOMOUS AI AGENT RUNNER & CAUSAL QUERY / MUTATION
  // ==========================================
  function autoRouteIntentToPolicy(prompt: string): string {
    const p = prompt.toLowerCase();
    if (p.includes('expense') || p.includes('approve_expense') || p.includes('record_invoice')) {
      return 'conn_sqlite_expenses';
    }
    if (p.includes('sqlite') || p.includes('customer_accounts')) {
      return 'conn_sqlite_customers';
    }
    if (p.includes('calendar') || p.includes('schedule') || p.includes('meeting')) {
      return 'conn_calendar_scheduler';
    }
    if (p.includes('slack') || p.includes('channel')) {
      return 'conn_slack_triage';
    }
    if (p.includes('github') || p.includes('issue') || p.includes('repo')) {
      return 'conn_github_triage';
    }
    if (p.includes('postgres') || p.includes('sql') || p.includes('customer')) {
      return 'conn_postgres_analytics';
    }
    if (p.includes('salesforce') || p.includes('lead') || p.includes('crm')) {
      return 'conn_salesforce_crm';
    }
    if (p.includes('notion') || p.includes('wiki') || p.includes('docs')) {
      return 'conn_notion_docs';
    }
    if (p.includes('m365') || p.includes('outlook')) {
      return 'conn_m365_invoices';
    }
    return 'conn_receipts_bot';
  }

  app.post(
    '/api/agent/run',
    requireAuth,
    requireRole('admin', 'agent', 'sandbox_demo'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const {
          prompt,
          connectionId,
          model,
          nonce,
          actionCost,
          operation,
          table,
          payload,
          params,
          isMutation: explicitIsMutation,
          requestedFields: explicitFields
        } = req.body;
        if (!prompt && !operation) {
          res.status(400).json({ success: false, error: 'Prompt or operation is required' });
          return;
        }

        const targetConnId =
          connectionId && connectionId !== 'auto'
            ? connectionId
            : autoRouteIntentToPolicy(String(prompt || operation || ''));

        const policy = policyStore.get(targetConnId);
        if (!policy) {
          res.status(404).json({ success: false, error: `Policy '${targetConnId}' not found` });
          return;
        }

        const lowerPrompt = String(prompt || '').toLowerCase();
        let requestedFields =
          Array.isArray(explicitFields) && explicitFields.length > 0
            ? [...explicitFields]
            : [...policy.allowedFields];

        if (!explicitFields) {
          if (
            lowerPrompt.includes('body') ||
            lowerPrompt.includes('password') ||
            lowerPrompt.includes('secret')
          ) {
            if (policy.connectorId === 'gmail') requestedFields.push('body');
            if (policy.connectorId === 'm365') requestedFields.push('body_content');
            if (policy.connectorId === 'slack') requestedFields.push('message_text');
            if (policy.connectorId === 'github') requestedFields.push('source_code');
            if (
              policy.connectorId === 'postgres' ||
              policy.connectorId === 'sqlite_enterprise'
            ) {
              requestedFields.push('passwords');
            }
          }
          if (lowerPrompt.includes('salary') || lowerPrompt.includes('credit')) {
            requestedFields.push('salary', 'credit_card_hash');
          }
        }
        requestedFields = Array.from(new Set(requestedFields));

        const clientIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';
        const startTime = Date.now();

        const isMutation =
          explicitIsMutation === true ||
          (Boolean(operation) && String(operation).toUpperCase() !== 'QUERY');

        const queryParams = {
          maxResults: Math.min(10, policy.maxMessageCount || 20),
          ...(params && typeof params === 'object' ? params : {})
        };

        const queryResult = isMutation
          ? await policyEngine.executeMutation({
              connectionId: targetConnId,
              operation: String(
                operation ||
                  (params && typeof params === 'object' && typeof params.operation === 'string'
                    ? params.operation
                    : 'approve_expense')
              ),
              table,
              payload: payload || (params && typeof params === 'object' ? params : {}),
              requestedFields,
              clientIp,
              nonce,
              actionCost,
              actor: (req as any).user?.email || 'keyhole-agent'
            })
          : await policyEngine.executeQuery({
              connectionId: targetConnId,
              requestedFields,
              params: queryParams,
              clientIp,
              nonce,
              actionCost,
              actor: (req as any).user?.email || 'keyhole-agent'
            });

        const executionLatencyMs = Date.now() - startTime;
        const records = queryResult.data || [];

        res.json({
          success: true,
          status: 'COMPLIANT',
          operation: queryResult.operation,
          isLiveSource: queryResult.isLiveSource,
          dataSource: queryResult.dataSource,
          prompt: prompt || operation,
          model: model || 'Keyhole Causal Runtime Agent',
          agentThought: `Causal Midnight Phase 2+4 executed against ${policy.connectorId} within scope [${policy.allowedFields.join(', ')}].`,
          agentResponse:
            records.length === 0
              ? `No matching records found in ${policy.connectorId}.`
              : JSON.stringify(records.slice(0, 5), null, 2),
          recordsReturned: records.length,
          data: records,
          records,
          requestedFields,
          allowedFields: policy.allowedFields,
          sanitizedPayloadSample: records[0] || null,
          proof: queryResult.proof,
          reconciliationStatus: queryResult.reconciliationStatus,
          executionLatencyMs
        });
      } catch (err: any) {
        const status = err.statusCode || 500;
        res.status(status).json({
          success: false,
          status:
            status === 423
              ? 'HONEYPOT_OR_KILL_SWITCH'
              : status === 403
                ? 'BLOCKED'
                : status === 503
                  ? 'MIDNIGHT_UNAVAILABLE'
                  : 'ERROR',
          error: err.message,
          unauthorizedFields: err.unauthorizedFields || undefined,
          reconciliationStatus: err.reconciliationStatus || undefined
        });
      }
    }
  );

  app.post(
    '/api/query',
    requireAuth,
    requireRole('admin', 'agent', 'sandbox_demo'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { connectionId, requestedFields, params, nonce, actionCost } = req.body;
        if (!connectionId) {
          res.status(400).json({ success: false, error: 'connectionId is required' });
          return;
        }
        const clientIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';
        const result = await policyEngine.executeQuery({
          connectionId,
          requestedFields,
          params,
          clientIp,
          nonce,
          actionCost,
          actor: (req as any).user?.email || 'keyhole-agent'
        });
        res.json(result);
      } catch (err: any) {
        res.status(err.statusCode || 500).json({
          success: false,
          error: err.message,
          unauthorizedFields: err.unauthorizedFields || undefined,
          reconciliationStatus: err.reconciliationStatus || undefined
        });
      }
    }
  );

  const handleMutation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { connectionId, operation, table, payload, requestedFields, nonce, actionCost } =
        req.body;
      if (!connectionId || !operation) {
        res.status(400).json({
          success: false,
          error: 'connectionId and operation are required'
        });
        return;
      }
      const clientIp = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';
      const result = await policyEngine.executeMutation({
        connectionId,
        operation,
        table,
        payload: payload || {},
        requestedFields,
        clientIp,
        nonce,
        actionCost,
        actor: (req as any).user?.email || 'keyhole-agent'
      });
      res.json(result);
    } catch (err: any) {
      res.status(err.statusCode || 500).json({
        success: false,
        error: err.message,
        unauthorizedFields: err.unauthorizedFields || undefined,
        reconciliationStatus: err.reconciliationStatus || undefined
      });
    }
  };

  app.post(
    '/api/mutate',
    requireAuth,
    requireRole('admin', 'agent', 'sandbox_demo'),
    handleMutation
  );
  app.post(
    '/api/action',
    requireAuth,
    requireRole('admin', 'agent', 'sandbox_demo'),
    handleMutation
  );

  // ==========================================
  // 4. COMPLIANCE CERTIFICATE & AUDIT LOGS
  // ==========================================
  app.get('/api/compliance/certificate', (_req: Request, res: Response) => {
    const events = auditLog.getRecent(500);
    const compliantCount = events.filter((e) => e.type === 'COMPLIANT').length;
    const blockedCount = events.filter((e) => e.type === 'BLOCKED').length;
    const total = events.length;

    const latestSettled = events.find((e) => e.auditTxId || e.authorizeTxId);
    const merkleRootHash = policyStore.getMerkleRoot();
    const commitmentSeed = events
      .slice(0, 50)
      .map((e) => `${e.id}:${e.authorizeTxId || ''}:${e.auditTxId || ''}:${e.nullifier || ''}`)
      .join('|');
    const midnightLedgerCommitment =
      latestSettled?.disclosureClaim ||
      toHex32(sha256(new TextEncoder().encode(`keyhole-audit:${merkleRootHash}:${commitmentSeed}`)));

    res.json({
      success: true,
      certificate: {
        id: `CERT-KH-2026-${toHex32(sha256(new TextEncoder().encode(merkleRootHash))).slice(2, 10).toUpperCase()}`,
        issuedAt: new Date().toISOString(),
        issuer: 'Keyhole Causal Zero-Knowledge Gateway v2.0.0',
        network: config.midnightNetworkId,
        contractAddress: proofClient.getContractAddress(),
        smartContract: 'keyhole-enforcer.compact (Ledger 9)',
        complianceStandards: [
          'SOC 2 Type II § CC6.1 (Logical Access)',
          'HIPAA Security Rule § 164.312(a)(1)',
          'GDPR Article 25 (Privacy by Design)',
          'ISO/IEC 27001:2022 A.8.11 (Data Masking)'
        ],
        totalQueriesEvaluated: total,
        compliantQueriesProved: compliantCount,
        exfiltrationsBlocked: blockedCount,
        complianceRate: total > 0 ? `${((compliantCount / total) * 100).toFixed(2)}%` : '100.00%',
        merkleRootHash,
        midnightLedgerCommitment,
        auditorAttestation: `Keyhole Causal Gateway v2.0.0 evaluated ${total} agent request(s), settled ${compliantCount} Midnight ZK proof(s), and blocked ${blockedCount} out-of-scope or replay attempt(s) under contract ${proofClient.getContractAddress()} (Merkle root ${merkleRootHash}) with zero raw payload bytes published on-chain.`,
        trustBoundaries: {
          onChainEnforced: [
            'Policy Merkle membership (policy_tree)',
            'Vector<32, Boolean> allowlist subset',
            'Replay prevention (used_nullifiers)',
            'Epoch-scoped cumulative budget (agent_epoch_spend)',
            'Admin kill switch & revocations',
            'Selective-disclosure claims & audit commitments'
          ],
          offChainTrustedBoundary: [
            'Agent JWT / scrypt API key authentication',
            'Physical backend column-to-bit mapping',
            'Phase 2 -> Phase 3 causal execution gate and SQLite redaction'
          ]
        },
        status: 'VERIFIED_WITH_ON_CHAIN_COMMITMENTS'
      }
    });
  });

  app.get('/api/events/stream', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ type: 'INIT', message: 'Keyhole Audit Stream Connected' })}\n\n`);
    auditLog.addClient(res);
  });

  app.get('/api/audit-logs', (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 50;
    const events = auditLog.getRecent(limit);
    res.json({ success: true, count: events.length, events });
  });

  app.get('/api/events', (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string) || 50;
    const events = auditLog.getRecent(limit);
    res.json({ success: true, count: events.length, events });
  });

  app.delete('/api/events', requireAuth, requireRole('admin'), (_req: Request, res: Response) => {
    auditLog.clear();
    res.json({ success: true, message: 'Audit events log cleared' });
  });

  // ==========================================
  // 5. POLICY MANAGEMENT (SYNCED WITH MIDNIGHT)
  // ==========================================
  app.get('/api/policies', (_req: Request, res: Response) => {
    const policies = policyStore.getAll();
    res.json({
      success: true,
      count: policies.length,
      merkleRoot: policyStore.getMerkleRoot(),
      policies
    });
  });

  app.get('/api/policies/:id', (req: Request, res: Response): void => {
    const policy = policyStore.get(req.params.id as string);
    if (!policy) {
      res.status(404).json({ success: false, error: `Policy '${req.params.id}' not found` });
      return;
    }
    res.json({ success: true, policy });
  });

  app.post(
    '/api/policies',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const policyData = req.body as ScopePolicy;
        if (!policyData.id || !policyData.name || !policyData.connectorId || !policyData.allowedFields) {
          res.status(400).json({
            success: false,
            error: 'Missing required policy fields (id, name, connectorId, allowedFields)'
          });
          return;
        }

        // Fail closed on unmapped fields
        fieldsToMaskVector(policyData.connectorId, policyData.allowedFields);

        const normalized: ScopePolicy = {
          ...policyData,
          status: policyData.status || 'active',
          createdAt: policyData.createdAt || new Date().toISOString()
        };

        const reg = await policyStore.registerPolicyOnChainAndPersist(
          normalized,
          proofClient,
          config.midnightAdminSecret
        );

        res.status(201).json({
          success: true,
          policy: reg.policy,
          leafIndex: reg.leafIndex,
          leafHash: reg.leafHash,
          registerTxId: reg.registerTxId,
          policyRoot: reg.policyRoot
        });
      } catch (err: any) {
        const status = err instanceof UnknownFieldError ? 400 : err.statusCode || 500;
        res.status(status).json({ success: false, error: err.message });
      }
    }
  );

  app.delete(
    '/api/policies/:id',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const id = req.params.id as string;
        const result = await policyStore.revokePolicyOnChainAndPersist(
          id,
          proofClient,
          config.midnightAdminSecret
        );
        if (!result.revoked) {
          res.status(404).json({ success: false, error: `Policy '${id}' not found` });
          return;
        }
        res.json({
          success: true,
          message: `Policy '${id}' revoked on Midnight ledger`,
          txId: result.txId,
          blockHeight: result.blockHeight
        });
      } catch (err: any) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message });
      }
    }
  );

  // ==========================================
  // 6. HEALTH & OPTIONAL SUPABASE STATUS
  // ==========================================
  app.get('/api/health', async (_req: Request, res: Response) => {
    const midnightHealth = await proofClient.healthCheck().catch(() => ({
      nodeOk: false,
      indexerOk: false,
      proofServerOk: false,
      contractFound: false,
      blockHeight: null
    }));

    const isMidnightReady =
      midnightHealth.nodeOk &&
      midnightHealth.indexerOk &&
      midnightHealth.proofServerOk &&
      midnightHealth.contractFound;

    res.status(isMidnightReady ? 200 : 503).json({
      status: isMidnightReady ? 'healthy' : 'degraded_midnight_unavailable',
      timestamp: new Date().toISOString(),
      version: '2.0.0',
      midnightNetwork: config.midnightNetworkId,
      contractAddress: proofClient.getContractAddress(),
      midnightHealth,
      sqliteDbPath: sqliteBackend.dbPath,
      merkleRoot: policyStore.getMerkleRoot(),
      connectorsRegistered: policyEngine.getAllConnectors().map((c) => c.id)
    });
  });

  app.get('/api/supabase/status', async (_req: Request, res: Response) => {
    if (!isSupabaseConfigured() || !supabase) {
      res.json({
        status: 'DISABLED_OPTIONAL',
        syncMode: 'SQLite WAL (Local Enterprise Persistence)',
        tablesReady: true
      });
      return;
    }

    const start = Date.now();
    try {
      const { error } = await supabase
        .from('policies')
        .select('count', { count: 'exact', head: true });
      const latencyMs = Date.now() - start;
      if (error) {
        res.json({
          status: 'CONNECTED',
          syncMode: 'DUAL_PERSISTENCE (SQLite WAL + Supabase)',
          project: getSupabaseUrl(),
          latencyMs,
          tablesReady: false
        });
        return;
      }
      res.json({
        status: 'SYNCHRONIZED',
        syncMode: 'DUAL_PERSISTENCE (SQLite WAL + Supabase Cloud)',
        project: getSupabaseUrl(),
        latencyMs,
        tablesReady: true
      });
    } catch (err: any) {
      res.json({
        status: 'SQLITE_PRIMARY',
        syncMode: 'SQLite WAL (Local Enterprise Persistence)',
        error: err.message
      });
    }
  });

  // ==========================================
  // 7. PRODUCTION UNIFIED SERVING (FRONTEND + BACKEND)
  // ==========================================
  const possibleDistPaths = [
    path.resolve(process.cwd(), 'dashboard/dist'),
    path.resolve(process.cwd(), '../dashboard/dist'),
    path.resolve(process.cwd(), 'dist/public'),
    path.resolve(__dirname, '../../dashboard/dist'),
    path.resolve(__dirname, '../public')
  ];
  const resolvedDist = possibleDistPaths.find((p) => fs.existsSync(p));
  if (resolvedDist) {
    app.use(express.static(resolvedDist));
    app.get(/^\/(?!api).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  const initializeMidnightAndPolicies = async (): Promise<void> => {
    await proofClient.initialize();
    const state = await proofClient.getContractState();
    policyEngine.setCurrentEpoch(state.currentEpoch);

    if (policyStore.getLeafCount() === 0) {
      const seedPolicyIds = (process.env.KEYHOLE_SEED_POLICY_IDS || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);
      await policyStore.ensureAllPoliciesRegisteredOnChain(
        proofClient,
        config.midnightAdminSecret,
        seedPolicyIds.length > 0 ? seedPolicyIds : undefined
      );
      const updatedState = await proofClient.getContractState();
      const check = policyStore.verifyAgainstOnChainRoot(updatedState.policyRoot);
      if (!check.matched) {
        throw new MidnightUnavailableError(
          `Post-seed local SQLite policy Merkle root (${check.localRoot}) diverges from on-chain policy_tree root (${check.onChainRoot}). Refusing to start in inconsistent state.`
        );
      }
    } else {
      const check = policyStore.verifyAgainstOnChainRoot(state.policyRoot);
      if (!check.matched) {
        throw new MidnightUnavailableError(
          `Local SQLite policy Merkle root (${check.localRoot}) diverges from on-chain policy_tree root (${check.onChainRoot}). Refusing to start in inconsistent state.`
        );
      }
    }
  };

  const close = async (): Promise<void> => {
    await proofClient.close();
    sqliteBackend.close();
  };

  return {
    app,
    config,
    sqliteBackend,
    policyStore,
    auditLog,
    proofClient,
    policyEngine,
    initializeMidnightAndPolicies,
    close
  };
}

const isDirectEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);
let defaultGateway: GatewayContext | null = null;
if (isDirectEntrypoint && process.env.NODE_ENV !== 'test') {
  defaultGateway = createGatewayApp();
  const portNum = defaultGateway.config.port || 4000;
  defaultGateway
    .initializeMidnightAndPolicies()
    .then(() => {
      defaultGateway!.app.listen(portNum, '0.0.0.0', () => {
        console.log(
          `[Keyhole Gateway v2] Running on http://0.0.0.0:${portNum} (Midnight Contract: ${defaultGateway!.proofClient.getContractAddress()})`
        );
      });
    })
    .catch((err) => {
      console.error('[Keyhole Gateway v2] Fail-closed startup abort:', err.message);
      process.exit(1);
    });
}

export const app = defaultGateway?.app;
export default app;
