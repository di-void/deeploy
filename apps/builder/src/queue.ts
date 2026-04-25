import type { ConnectionOptions } from "bullmq";

import { env } from "./env.js";

export function getBuilderQueueConnection(): ConnectionOptions {
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    db: env.REDIS_DB,
  } satisfies ConnectionOptions;
}
