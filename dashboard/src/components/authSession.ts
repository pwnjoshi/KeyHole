export const SANDBOX_JWT_STORAGE_KEY = 'keyhole-sandbox-jwt';

export function getExistingToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('keyhole-jwt') || sessionStorage.getItem(SANDBOX_JWT_STORAGE_KEY);
}

export async function ensureAuthToken(allowSandboxFallback: boolean = true): Promise<string | null> {
  const existing = getExistingToken();
  if (existing) return existing;
  if (!allowSandboxFallback) return null;

  try {
    const res = await fetch('/api/auth/sandbox-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.token) {
      sessionStorage.setItem(SANDBOX_JWT_STORAGE_KEY, data.token);
      return data.token;
    }
  } catch {
    // caller handles missing token
  }
  return null;
}

export async function buildAuthHeaders(allowSandboxFallback: boolean = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await ensureAuthToken(allowSandboxFallback);
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}
