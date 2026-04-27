FROM node:24-alpine AS workspace-build

RUN corepack enable

WORKDIR /app

ARG VITE_API_URL=http://localhost:4000/trpc
ENV VITE_API_URL=${VITE_API_URL}

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/builder/package.json apps/builder/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/api/package.json packages/api/package.json
COPY packages/build/package.json packages/build/package.json
COPY packages/redis-streams/package.json packages/redis-streams/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/storage/package.json packages/storage/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

FROM workspace-build AS builder-deploy

RUN pnpm deploy --filter @deeploy/builder --prod --legacy /out

FROM workspace-build AS worker-deploy

RUN pnpm deploy --filter @deeploy/worker --prod --legacy /out

FROM moby/buildkit:v0.25.1 AS buildkit-tools

FROM debian:bookworm-slim AS railpack-tools

ARG RAILPACK_VERSION=0.23.0
ARG TARGETARCH

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl tar \
  && rm -rf /var/lib/apt/lists/*

RUN set -eux; \
    case "$TARGETARCH" in \
      amd64) railpack_arch="x86_64" ;; \
      arm64) railpack_arch="arm64" ;; \
      *) echo "Unsupported TARGETARCH: $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    curl -fsSL "https://github.com/railwayapp/railpack/releases/download/v${RAILPACK_VERSION}/railpack-v${RAILPACK_VERSION}-${railpack_arch}-unknown-linux-musl.tar.gz" \
      | tar -xzf - -C /usr/local/bin

# SERVER
FROM node:24-alpine AS server

RUN corepack enable

WORKDIR /app

COPY --from=workspace-build /app /app
COPY --from=workspace-build /app/apps/server/drizzle.config.ts /app/apps/server/drizzle.config.ts
COPY --from=workspace-build /app/apps/server/drizzle /app/apps/server/drizzle

WORKDIR /app/apps/server

EXPOSE 4000

CMD ["node", "dist/index.mjs"]

# BUILDER
FROM node:24-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder-deploy /out /app
COPY --from=buildkit-tools /usr/bin/buildctl /usr/local/bin/buildctl
COPY --from=buildkit-tools /usr/bin/buildkitd /usr/local/bin/buildkitd
COPY --from=buildkit-tools /usr/bin/buildkit-runc /usr/local/bin/buildkit-runc
COPY --from=railpack-tools /usr/local/bin/railpack /usr/local/bin/railpack

RUN chmod +x /app/scripts/container-entrypoint.sh \
  && railpack --version \
  && buildctl --version \
  && buildkitd --version

EXPOSE 4100

CMD ["sh", "scripts/container-entrypoint.sh"]

# WORKER
FROM node:24-slim AS worker

WORKDIR /app

COPY --from=worker-deploy /out /app

EXPOSE 4200

CMD ["node", "dist/index.mjs"]

# WEB
FROM node:24-alpine AS web

RUN corepack enable

WORKDIR /app

COPY --from=workspace-build /app /app

WORKDIR /app/apps/web

EXPOSE 3000

CMD ["pnpm", "preview"]
