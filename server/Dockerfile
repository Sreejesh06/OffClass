# --- Build Stage ---
FROM node:22-alpine AS builder

RUN apk add --no-cache openssl
ENV CI=true \
    PUPPETEER_SKIP_DOWNLOAD=true

RUN corepack enable && corepack prepare pnpm@10.8.0 --activate
WORKDIR /app

# Copy workspace manifests for deterministic lockfile resolution
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY client/package.json ./client/
COPY server/package.json ./server/
COPY shared/package.json ./shared/
COPY e2e/package.json ./e2e/

# Install server + shared dependencies (including build tooling)
RUN pnpm install --filter server... --frozen-lockfile

# Copy workspace source explicitly (avoids copying host node_modules or local .env)
COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src
COPY server/prisma ./server/prisma
COPY server/tsconfig.json server/tsup.config.ts ./server/
COPY server/src ./server/src

# Generate Prisma Client and compile TypeScript entrypoints (API + standalone BullMQ worker)
RUN pnpm --filter shared --if-present build \
 && pnpm --filter server exec prisma generate \
 && pnpm --filter server build \
 && ([ -f server/dist/workers/syncWorker.js ] || pnpm --filter server exec tsup src/workers/syncWorker.ts --out-dir dist/workers --no-clean)


# --- Production Stage ---
FROM node:22-alpine AS runner

# Prisma requires OpenSSL on Alpine Linux; wget included for CLI diagnostics
RUN apk add --no-cache openssl wget

ENV CI=true \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PNPM_HOME="/pnpm" \
    PATH="/pnpm:$PATH" \
    NODE_ENV=production

# Enable pnpm and pre-install Prisma CLI + tsx so `prisma migrate deploy` and `prisma db seed`
# execute offline in <1s as non-root `node` user without runtime package downloads
RUN corepack enable && corepack prepare pnpm@10.8.0 --activate \
 && pnpm add -g prisma@6.19.3 tsx@4.23.13

WORKDIR /app

# Copy workspace manifests and install production-only dependencies
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY client/package.json ./client/
COPY server/package.json ./server/
COPY shared/package.json ./shared/
COPY e2e/package.json ./e2e/

RUN pnpm install --filter server... --prod --frozen-lockfile

# Copy shared schemas, compiled server output, and Prisma schema/migrations/seed scripts
COPY shared/src ./shared/src
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

WORKDIR /app/server

# Generate Prisma Client for Alpine musl-openssl-3.0.x runtime and hand ownership to non-root user
RUN prisma generate \
 && chmod +x /usr/local/bin/docker-entrypoint.sh \
 && chown -R node:node /app

USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=30s \
  CMD ["node", "-e", "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
