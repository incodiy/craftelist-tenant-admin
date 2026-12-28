#syntax=docker/dockerfile:1

FROM node:20-alpine AS base
WORKDIR /workspace/apps/ovenibu/app

FROM base AS builder
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_APP_DOMAIN=app.craftelist.id
ARG NEXT_PUBLIC_STOREFRONT_BASE_URL=""
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_APP_DOMAIN=$NEXT_PUBLIC_APP_DOMAIN
ENV NEXT_PUBLIC_STOREFRONT_BASE_URL=$NEXT_PUBLIC_STOREFRONT_BASE_URL
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=craftelist_ui . /workspace/apps/ovenibu/craftelist-ui
COPY --from=incodiy_pkgs . /workspace/packages
RUN --mount=type=cache,id=craftelist-npm-cache,target=/root/.npm \
    for d in /workspace/packages/*; do \
      if [ -f "$d/package.json" ]; then \
        node -e "const fs=require('fs'),f=process.argv[1],j=JSON.parse(fs.readFileSync(f,'utf8')); if(j.scripts){delete j.scripts.prepare; delete j.scripts.prepublishOnly;} fs.writeFileSync(f,JSON.stringify(j,null,2));" "$d/package.json"; \
        rm -rf "$d/node_modules"; \
        (cd "$d" && npm ci --omit=dev --omit=peer --ignore-scripts --no-audit --no-fund); \
      fi; \
    done && \
    rm -rf /workspace/apps/ovenibu/craftelist-ui/node_modules && \
    cd /workspace/apps/ovenibu/craftelist-ui && \
    npm install --ignore-scripts --no-audit --no-fund
COPY package.json package-lock.json* ./
RUN --mount=type=cache,id=craftelist-npm-cache,target=/root/.npm \
    npm install --ignore-scripts --no-audit --no-fund
COPY . .
RUN --mount=type=cache,id=craftelist-tenant-admin-next-cache,target=/workspace/apps/ovenibu/app/.next/cache \
    npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3002
ENV HOSTNAME="0.0.0.0"
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/ovenibu/app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /workspace/apps/ovenibu/app/.next/static ./.next/static
USER nextjs
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${PORT:-3002}/login" >/dev/null || exit 1
CMD ["node", "server.js"]
