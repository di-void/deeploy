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
- Bucket name `deeploy-uploads`

The bucket is created automatically by the `minio-create-bucket` service and is explicitly kept private.

Server-side MinIO environment variables:

- `MINIO_ENDPOINT`
- `MINIO_PORT`
- `MINIO_USE_SSL`
- `MINIO_ACCESS_KEY`
- `MINIO_SECRET_KEY`
- `MINIO_BUCKET`

Default local Docker Compose values:

- `MINIO_ENDPOINT=minio`
- `MINIO_PORT=9000`
- `MINIO_USE_SSL=false`
- `MINIO_ACCESS_KEY=minioadmin`
- `MINIO_SECRET_KEY=minioadmin`
- `MINIO_BUCKET=deeploy-uploads`

ZIP upload flow overview:

1. The web app requests a presigned PUT URL from the server.
2. The browser uploads the ZIP directly to MinIO.
3. The web app finalizes the deployment by creating the deployment row in Postgres.
4. If deployment creation fails after a successful upload, the client immediately calls a cleanup mutation to delete the orphaned object.

The bucket must remain private. If authenticated ZIP downloads are needed later, add a server-generated presigned download endpoint instead of storing public object URLs.
