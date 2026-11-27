# --- Build Stage ---
FROM node:22-alpine AS builder

ENV CI=true \
    PUPPETEER_SKIP_DOWNLOAD=true

RUN corepack enable && corepack prepare pnpm@10.8.0 --activate
WORKDIR /app

# Copy workspace manifests for deterministic lockfile resolution
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY client/package.json ./client/
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY e2e/package.json ./e2e/

# Install only client + shared workspace dependencies
RUN pnpm install --filter client... --frozen-lockfile

# Copy source explicitly so host node_modules/.env never pollute container layers
COPY shared/tsconfig.json ./shared/
COPY shared/src ./shared/src
COPY client/index.html client/vite.config.ts client/tsconfig.json client/tsconfig.app.json client/tsconfig.node.json client/components.json ./client/
COPY client/public ./client/public
COPY client/src ./client/src

# Optional build-time Vite variables for Polygon Amoy on-chain credential verification
ARG VITE_POLYGON_RPC_URL=https://rpc-amoy.polygon.technology
ARG VITE_ANCHOR_CONTRACT_ADDRESS=0x0000000000000000000000000000000000000000
ARG VITE_CRYPTID_REGISTRY_ADDRESS=0x0000000000000000000000000000000000000000
ENV VITE_POLYGON_RPC_URL=$VITE_POLYGON_RPC_URL \
    VITE_ANCHOR_CONTRACT_ADDRESS=$VITE_ANCHOR_CONTRACT_ADDRESS \
    VITE_CRYPTID_REGISTRY_ADDRESS=$VITE_CRYPTID_REGISTRY_ADDRESS

# Build shared workspace (if build script exists) and compile the Vite SPA
RUN pnpm --filter shared --if-present build && pnpm --filter client build

# --- Production Stage ---
FROM caddy:2-alpine

# Copy built static SPA bundle from builder
COPY --from=builder /app/client/dist /var/www/html

# Copy Caddy reverse-proxy and static server configuration
COPY Caddyfile /etc/caddy/Caddyfile

EXPOSE 80 443 443/udp
