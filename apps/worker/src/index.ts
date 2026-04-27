import "dotenv/config";

import { DEPLOY_QUEUE_NAME } from "@deeploy/build";

import { env } from "./env.js";
import { getWorkerQueueConnection } from "./queue.js";
import { startWorker } from "./worker.js";

async function start() {
  getWorkerQueueConnection();

  const worker = await startWorker();

  const shutdown = async (signal: NodeJS.Signals) => {
    console.log("Worker service shutting down", { signal });
    await worker.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  console.log("Worker service ready", {
    host: env.HOST,
    port: env.PORT,
    queueName: DEPLOY_QUEUE_NAME,
    redisHost: env.REDIS_HOST,
    redisPort: env.REDIS_PORT,
    tempWorkdir: env.TEMP_WORKDIR,
    dockerNetwork: env.DOCKER_NETWORK,
    caddyAdminUrl: env.CADDY_ADMIN_URL,
  });
}

start().catch((error) => {
  console.error("Worker service failed to start", { error });
  process.exit(1);
});
