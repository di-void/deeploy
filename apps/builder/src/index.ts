import "dotenv/config";

import { BUILD_QUEUE_NAME } from "@deeploy/build";

import { env } from "./env.js";
import { getBuilderQueueConnection } from "./queue.js";
import { startBuilderWorker } from "./worker.js";

async function start() {
  getBuilderQueueConnection();

  const worker = await startBuilderWorker();

  const shutdown = async (signal: NodeJS.Signals) => {
    console.log("Builder service shutting down", { signal });
    await worker.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  console.log("Builder service ready", {
    buildkitHost: env.BUILDKIT_HOST,
    host: env.HOST,
    port: env.PORT,
    queueName: BUILD_QUEUE_NAME,
    redisHost: env.REDIS_HOST,
    redisPort: env.REDIS_PORT,
    scope: "source-builds",
    tempWorkdir: env.TEMP_WORKDIR,
  });
}

start().catch((error) => {
  console.error("Builder service failed to start", { error });
  process.exit(1);
});
