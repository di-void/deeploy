FROM node:24-alpine AS build

RUN corepack enable

WORKDIR /app

ARG VITE_API_URL=http://localhost:4000/trpc
ENV VITE_API_URL=${VITE_API_URL}

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/api/package.json packages/api/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build

# SERVER
FROM node:24-alpine AS server

RUN corepack enable

WORKDIR /app

COPY --from=build /app /app
COPY --from=build /app/apps/server/drizzle.config.ts /app/apps/server/drizzle.config.ts
COPY --from=build /app/apps/server/drizzle /app/apps/server/drizzle

WORKDIR /app/apps/server

EXPOSE 4000

CMD ["node", "dist/index.mjs"]

# WEB
FROM node:24-alpine AS web

RUN corepack enable

WORKDIR /app

COPY --from=build /app /app

WORKDIR /app/apps/web

EXPOSE 3000

CMD ["pnpm", "preview"]
