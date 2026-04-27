# Deeploy Monorepo

Monorepo scaffold for a miniature railway-like code intake platform built with tRPC, Fastify, TanStack Router, TanStack Query, Tailwind CSS, Vite, and React.

## Apps

- `apps/web`: React client with TanStack Router and Query
- `apps/server`: Fastify server exposing tRPC endpoints

## Packages

- `packages/api`: Shared tRPC router, procedures, and schemas
- `packages/typescript-config`: Shared TypeScript configuration

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm typecheck
```

## Docker Compose

Bring up the full stack on a fresh machine with:

```bash
docker compose up --build
```

Services:

- Web UI: `http://localhost:3000`
- API server: `http://localhost:4000`
- Postgres: `localhost:5432`
- MinIO API: `http://localhost:9000`
- MinIO console: `http://localhost:9001`

The server applies Drizzle migrations and seeds the database automatically on startup, so no separate setup step is required.
In Docker Compose this is done by running `pnpm db:migrate && pnpm db:seed` before the server starts.

## MinIO Uploads

ZIP uploads are stored in a private MinIO bucket and are not exposed as public URLs.

Docker Compose provisions MinIO with:

- API port `9000`
- Console port `9001`
- Upload bucket `deeploy-uploads`
- Artifact bucket `deeploy-artifacts`

Both buckets are created automatically by the `minio-create-buckets` service and are explicitly kept private.

The builder container is self-contained: it starts an embedded BuildKit daemon and talks to it over `unix:///run/buildkit/buildkitd.sock`.

Server-side MinIO environment variables:

- `MINIO_ENDPOINT`
- `MINIO_PORT`
- `MINIO_PUBLIC_ENDPOINT`
- `MINIO_PUBLIC_PORT`
- `MINIO_PUBLIC_USE_SSL`
- `MINIO_USE_SSL`
- `MINIO_ACCESS_KEY`
- `MINIO_SECRET_KEY`
- `MINIO_BUCKET`
- `MINIO_ARTIFACT_BUCKET`

Default local Docker Compose values:

- `MINIO_ENDPOINT=minio`
- `MINIO_PORT=9000`
- `MINIO_PUBLIC_ENDPOINT=localhost`
- `MINIO_PUBLIC_PORT=9000`
- `MINIO_PUBLIC_USE_SSL=false`
- `MINIO_USE_SSL=false`
- `MINIO_ACCESS_KEY=minioadmin`
- `MINIO_SECRET_KEY=minioadmin`
- `MINIO_BUCKET=deeploy-uploads`
- `MINIO_ARTIFACT_BUCKET=deeploy-artifacts`

ZIP upload flow overview:

1. The web app requests a presigned PUT URL from the server.
2. Server signs URL with public MinIO host, so browser uploads to `localhost:9000` while containers still use internal `minio:9000`.
3. The web app finalizes the deployment by creating the deployment row in Postgres.
4. If deployment creation fails after a successful upload, the client immediately calls a cleanup mutation to delete the orphaned object.

Build progress is persisted in `deployment_logs` for polling. Live Redis pub/sub or SSE log streaming is intentionally out of scope for this phase.

Both buckets must remain private. If authenticated ZIP downloads are needed later, add a server-generated presigned download endpoint instead of storing public object URLs.
