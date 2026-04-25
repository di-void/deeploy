import { eq } from "drizzle-orm";

import { deployments } from "@deeploy/db";
import {
  getAllLogEntries,
  deleteStream,
  isCompletionSignal,
  setStreamTTL,
} from "@deeploy/redis-streams";

import { db } from "../db/client.js";
import { env } from "../env.js";
import { redisStreamClient } from "./deployments.js";
import { storageService } from "./storage.js";

const STREAM_SAFETY_TTL_SECONDS = 24 * 60 * 60;

export async function archiveDeploymentLogs(deploymentId: string) {
  const entries = await getAllLogEntries(redisStreamClient, deploymentId);

  const logLines = entries
    .filter((entry) => !isCompletionSignal(entry))
    .map((entry) =>
      JSON.stringify({
        time: entry.emittedAt,
        step: entry.step,
        level: entry.level,
        message: entry.message,
      }),
    );

  if (logLines.length === 0) {
    return null;
  }

  const content = logLines.join("\n");
  const body = Buffer.from(content, "utf-8");
  const objectKey = `logs/${deploymentId}.ndjson`;

  await storageService.uploadLogFile({ body, objectKey });

  await db
    .update(deployments)
    .set({
      logFileBucket: env.MINIO_LOGS_BUCKET,
      logFileObjectKey: objectKey,
      updatedAt: new Date(),
    })
    .where(eq(deployments.id, deploymentId));

  try {
    await deleteStream(redisStreamClient, deploymentId);
  } catch {
    await setStreamTTL(redisStreamClient, deploymentId, STREAM_SAFETY_TTL_SECONDS);
  }

  return { bucket: env.MINIO_LOGS_BUCKET, objectKey };
}
