# Keyhole v2 Causal Zero-Knowledge Gateway — Stateful Container Deployment
# Note: Requires Node.js 24 (for built-in node:sqlite) and reachable Midnight devnet services
# (MIDNIGHT_NODE_URL, MIDNIGHT_INDEXER_URL, MIDNIGHT_PROOF_SERVER_URL).
FROM node:24-slim AS builder

WORKDIR /app

# Copy all repository source files
COPY . .

# Install dependencies and build contracts TS bindings, TypeScript SDK, Gateway, and Dashboard
# (contracts/build/ Compact artifacts are pre-compiled and committed for container builds)
RUN npm install
RUN npm install --prefix dashboard @rollup/rollup-linux-x64-gnu
RUN npm run compile:ts --prefix contracts && npm run build:sdk && npm run build --prefix gateway && npm run build --prefix dashboard

# Production runtime stage
FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/contracts ./contracts
COPY --from=builder /app/sdk/typescript ./sdk/typescript
COPY --from=builder /app/gateway ./gateway
COPY --from=builder /app/dashboard/dist ./dashboard/dist

EXPOSE 4000

CMD ["node", "gateway/dist/index.js"]
