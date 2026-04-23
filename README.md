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
