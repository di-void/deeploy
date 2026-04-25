import { Queue, type ConnectionOptions } from "bullmq";

import { BUILD_QUEUE_NAME, type BuildJobPayload } from "@deeploy/build";

import { env } from "../env.js";

export function getBuildQueueConnection(): ConnectionOptions {
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    db: env.REDIS_DB,
  } satisfies ConnectionOptions;
}

export function createBuildQueue() {
  return new Queue<BuildJobPayload>(BUILD_QUEUE_NAME, {
    connection: getBuildQueueConnection(),
  });
}

export const buildQueue = createBuildQueue();
