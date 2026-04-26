import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";

import { deploymentLogs, deployments } from "@deeploy/db";
import type {
  DeploymentLogLevel,
  DeploymentRow,
  DeploymentStatus,
} from "@deeploy/db";
import { addLogEntry, createRedisClient } from "@deeploy/redis-streams";

import { db } from "../db/client.js";
import { env } from "../env.js";

export const redisClient = createRedisClient({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  db: env.REDIS_DB,
});

export type DeploymentArtifactMetadata = {
  artifactBucket: string;
  artifactContentType: string;
  artifactObjectKey: string;
  artifactSizeBytes: number;
  imageDigest?: string | null;
  imageTag: string;
};

export async function getDeploymentById(deploymentId: string) {
  const [deployment] = await db
    .select()
    .from(deployments)
    .where(eq(deployments.id, deploymentId))
    .limit(1);

  return deployment ?? null;
}

async function getNextLogSequence(deploymentId: string) {
  const [result] = await db
    .select({
      maxSequence: sql<number>`coalesce(max(${deploymentLogs.sequence}), 0)`,
    })
    .from(deploymentLogs)
    .where(eq(deploymentLogs.deploymentId, deploymentId));

  return (result?.maxSequence ?? 0) + 1;
}

export async function appendDeploymentLog(
  deploymentId: string,
  step: string,
  level: DeploymentLogLevel,
  message: string,
) {
  const now = new Date();

  await db.insert(deploymentLogs).values({
    id: randomUUID(),
    deploymentId,
    sequence: await getNextLogSequence(deploymentId),
    step,
    level,
    message,
    emittedAt: now,
  });

  await addLogEntry(redisClient, deploymentId, {
    step,
    level,
    message,
    emittedAt: now.toISOString(),
  });
}

export async function streamBuildLog(
  deploymentId: string,
  step: string,
  level: DeploymentLogLevel,
  message: string,
) {
  await addLogEntry(redisClient, deploymentId, {
    step,
    level,
    message,
    emittedAt: new Date().toISOString(),
  });
}

export async function markDeploymentStatus(
  deployment: DeploymentRow,
  status: DeploymentStatus,
  summary: string,
) {
  const now = new Date();
  const startedAtMs = deployment.startedAt.getTime();

  await db
    .update(deployments)
    .set({
      status,
      summary,
      finishedAt: status === "building" ? null : now,
      durationMs: status === "building" ? null : now.getTime() - startedAtMs,
      updatedAt: now,
    })
    .where(eq(deployments.id, deployment.id));
}

export async function markDeploymentSuccess(
  deployment: DeploymentRow,
  summary: string,
  artifact: DeploymentArtifactMetadata,
) {
  const now = new Date();

  await db
    .update(deployments)
    .set({
      status: "live",
      summary,
      artifactBucket: artifact.artifactBucket,
      artifactContentType: artifact.artifactContentType,
      artifactObjectKey: artifact.artifactObjectKey,
      artifactSizeBytes: artifact.artifactSizeBytes,
      imageTag: artifact.imageTag,
      imageDigest: artifact.imageDigest ?? null,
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

export async function updateDeploymentGitMetadata(
  deploymentId: string,
  metadata: {
    gitBranch: string;
    gitCommitSha: string | null;
  },
) {
  await db
    .update(deployments)
    .set({
      gitBranch: metadata.gitBranch,
      gitCommitSha: metadata.gitCommitSha,
      updatedAt: new Date(),
    })
    .where(eq(deployments.id, deploymentId));
}
