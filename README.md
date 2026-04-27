# Deeploy

Deeploy is a small deployment platform for user-submitted web apps. It accepts either a ZIP upload or a public GitHub repository URL, builds the project into an OCI image, starts it in Docker, and exposes it on a per-deployment localhost subdomain.

## What the repo contains

- `apps/web`: React + Vite UI for creating deployments and viewing deployment status/logs
- `apps/server`: Fastify + tRPC API for submission intake, deployment records, uploads, and log streaming
- `apps/builder`: BullMQ worker that fetches source code, runs Railpack + BuildKit, and uploads build artifacts
- `apps/worker`: BullMQ worker that loads built images into Docker, starts containers, and registers Caddy routes
- `packages/api`: shared tRPC router and DTO types
- `packages/build`: shared deployment/build helpers
- `packages/db`: Drizzle schema and shared DB types
- `packages/redis-streams`: Redis helpers for streaming/completion signals
- `packages/storage`: S3-compatible storage helpers used with MinIO

## Current deployment flow

1. A user submits either a `.zip` file or a public GitHub repo URL in the web app.
2. ZIP uploads are written to a private MinIO bucket through a presigned upload URL.
3. The server creates a deployment record in Postgres and enqueues a build job in Redis/BullMQ.
4. The builder downloads the source, resolves GitHub metadata when needed, runs Railpack, and produces an OCI image tarball with BuildKit.
5. The built artifact is uploaded to MinIO.
6. The deploy worker loads the image into Docker, starts the container, and registers a Caddy reverse-proxy route.
7. The deployment becomes reachable at `http://<deployment-id>.localhost`.

## Runtime dependencies

The full stack depends on:

- Postgres for deployment state and logs
- Redis for BullMQ queues and streaming signals
- MinIO for uploaded source archives, OCI artifacts, and archived logs
- Docker for running deployed apps
- Caddy admin API for dynamic reverse-proxy routes
- BuildKit + Railpack inside the builder service

## Local development

### Full stack with Docker Compose

This is the simplest way to run the project end to end:

```bash
docker compose up --build
```

Default local endpoints:

- Web UI: `http://localhost:3000`
- API: `http://localhost:4000`
- Postgres: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `http://localhost:9000`
- MinIO console: `http://localhost:9001`
- Caddy admin API: `http://localhost:2019`

Docker Compose also provisions these private MinIO buckets:

- `deeploy-uploads`
- `deeploy-artifacts`
- `deeploy-logs`

### Workspace commands

Install dependencies:

```bash
pnpm install
```

Useful top-level commands:

```bash
pnpm dev
pnpm build
pnpm typecheck
pnpm dev:web
pnpm dev:server
pnpm dev:builder
```

The root `dev` script runs the workspace dev tasks through Turbo. There is no dedicated root script for `worker`; run it directly when needed:

```bash
pnpm --filter @deeploy/worker dev
```

## Environment notes

Env examples live in:

- `apps/web/.env.example`
- `apps/server/.env.example`
- `apps/builder/.env.example`
- `apps/worker/.env.example`

Important configuration areas:

- `VITE_API_URL` for the web app
- `DATABASE_URL` for server, builder, and worker
- Redis connection settings for builder and worker
- MinIO endpoint, credentials, and bucket names
- `BUILDKIT_HOST` and `TEMP_WORKDIR` for the builder
- `CADDY_ADMIN_URL`, `DOCKER_NETWORK`, and `DEPLOYED_APP_PORT` for the deploy worker

## Project behavior worth knowing

- Only `.zip` uploads are accepted for archive-based submissions.
- Git deployments currently support public GitHub repositories.
- ZIP uploads are capped at `500 MB`.
- Uploaded source archives, built OCI artifacts, and archived logs are stored in private MinIO buckets.
- Deployment logs are persisted in Postgres and streamed through the API.
