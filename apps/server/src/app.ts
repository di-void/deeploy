import cors from "@fastify/cors";
import { fastifyTRPCPlugin } from "@trpc/server/adapters/fastify";
import Fastify from "fastify";

import { appRouter, createTRPCContext } from "@deeploy/api";
import { dbClient } from "./db/client.js";
import { env } from "./env.js";
import { buildQueue } from "./queue/build-queue.js";
import {
  createGitDeployment,
  createZipDeployment,
  getDeploymentById,
  listDeployments,
} from "./services/deployments.js";
import { streamDeploymentLogs } from "./services/deployment-logs.js";
import { storageService } from "./services/storage.js";

export async function mountRoutes() {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  });

  await app.register(fastifyTRPCPlugin, {
    prefix: "/trpc",
    trpcOptions: {
      router: appRouter,
      createContext: () =>
        createTRPCContext({
          services: {
            storage: {
              createPresignedDeploymentUpload:
                storageService.createPresignedDeploymentUpload,
              deleteObject: storageService.deleteObject,
            },
            deployments: {
              list: listDeployments,
              byId: getDeploymentById,
              createGit: createGitDeployment,
              createZip: createZipDeployment,
            },
            deploymentLogs: {
              streamLogs: streamDeploymentLogs,
            },
          },
        }),
    },
  });

  app.addHook("onClose", async () => {
    await buildQueue.close();
    await dbClient.end();
  });

  app.get("/health", async () => ({
    status: "ok",
    app: "deeploy",
  }));

  return app;
}
