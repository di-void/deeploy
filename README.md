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

The server applies Drizzle migrations and seeds the database automatically on startup, so no separate setup step is required.
In Docker Compose this is done by running `pnpm db:migrate && pnpm db:seed` before the server starts.
