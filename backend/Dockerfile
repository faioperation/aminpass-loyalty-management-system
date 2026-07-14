# =============================================================================
# Backend — Multi-Stage Dockerfile
# =============================================================================
# Stage 1: deps — install production dependencies only
# Stage 2: builder — generate Prisma client
# Stage 3: runner — lean production image
# =============================================================================

# ---- Stage 1: Dependency installer ----
FROM node:20-alpine AS deps
WORKDIR /app

# Copy package manifests first (layer cache)
COPY package.json package-lock.json ./

# Install ALL deps (need devDeps for prisma generate)
RUN npm ci --frozen-lockfile

# ---- Stage 2: Builder — Prisma client generation ----
FROM node:20-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client
RUN npx prisma generate

# ---- Stage 3: Production runner ----
FROM node:20-alpine AS runner
WORKDIR /app

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

ENV NODE_ENV=production

# Create a non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser  -u 1001 -S expressjs -G nodejs

# Copy only what is needed
COPY --from=builder --chown=expressjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=expressjs:nodejs /app/src        ./src
COPY --from=builder --chown=expressjs:nodejs /app/prisma     ./prisma
COPY --from=builder --chown=expressjs:nodejs /app/package.json ./package.json

# Create writable upload directory
RUN mkdir -p uploads && chown expressjs:nodejs uploads

# Apple/Google Wallet certs directory (mounted as volume in production)
RUN mkdir -p certs && chown expressjs:nodejs certs

USER expressjs

EXPOSE 8001

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:8001/ || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
