import { eq } from "drizzle-orm";

import { deployments } from "@deeploy/db";
import type { DeploymentRow } from "@deeploy/db";
import { addLogEntry, createRedisClient } from "@deeploy/redis-streams";

import { db } from "../db/client.js";
import { env } from "../env.js";

export const redisClient = createRedisClient({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  db: env.REDIS_DB,
});

export async function getDeploymentById(deploymentId: string) {
  const [deployment] = await db
    .select()
    .from(deployments)
    .where(eq(deployments.id, deploymentId))
    .limit(1);

  return deployment ?? null;
}

export async function appendDeploymentLog(
  deploymentId: string,
  step: string,
  level: "error" | "info" | "success" | "warn",
  message: string,
) {
  await addLogEntry(redisClient, deploymentId, {
    step,
    level,
    message,
    emittedAt: new Date().toISOString(),
  });
}

export async function markDeploymentLive(
  deployment: DeploymentRow,
  deployUrl: string,
) {
  const now = new Date();

  await db
    .update(deployments)
    .set({
      status: "live",
      summary: "Deployment is live and serving traffic.",
      deployUrl,
      finishedAt: now,
      durationMs: now.getTime() - deployment.startedAt.getTime(),
      updatedAt: now,
    })
    .where(eq(deployments.id, deployment.id));
}

export async function markDeploymentFailed(
  deployment: DeploymentRow,
  summary: string,
) {
  const now = new Date();

  await db
    .update(deployments)
    .set({
      status: "failed",
      summary,
      finishedAt: now,
      durationMs: now.getTime() - deployment.startedAt.getTime(),
      updatedAt: now,
    })
    .where(eq(deployments.id, deployment.id));
}
