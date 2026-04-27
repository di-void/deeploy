import { Queue, type ConnectionOptions } from "bullmq";

import { BUILD_QUEUE_NAME, type BuildJobPayload } from "@deeploy/build";

import { env } from "../env.js";

export function createBuildQueue() {
  return new Queue<BuildJobPayload>(BUILD_QUEUE_NAME, {
    connection: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      db: env.REDIS_DB,
    },
  });
}

export const buildQueue = createBuildQueue();
