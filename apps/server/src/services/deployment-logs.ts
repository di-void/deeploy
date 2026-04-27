import { eq } from "drizzle-orm";

import type { DeploymentLogEvent, DeploymentLogItem } from "@deeploy/api";
import { toDeploymentLogItem } from "@deeploy/build";
import { deployments } from "@deeploy/db";
import {
  addLogEntry,
  createRedisClient,
  getAllLogEntries,
  isCompletionSignal,
  readLogEntries,
  type StreamLogEntry,
} from "@deeploy/redis-streams";

import { db } from "../db/client.js";
import { env } from "../env.js";

const redisClient = createRedisClient({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  db: env.REDIS_DB,
});

function mapStreamEntryToLogItem(entry: StreamLogEntry): DeploymentLogItem {
  return toDeploymentLogItem(entry);
}

async function resolveInternalDeploymentId(
  displayId: string,
): Promise<string | null> {
  const [record] = await db
    .select({ id: deployments.id })
    .from(deployments)
    .where(eq(deployments.displayId, displayId))
    .limit(1);

  return record?.id ?? null;
}

export async function appendDeploymentLog(
  internalId: string,
  step: string,
  level: string,
  message: string,
  emittedAt = new Date().toISOString(),
) {
  await addLogEntry(redisClient, internalId, {
    step,
    level,
    message,
    emittedAt,
  });
}

export async function getCurrentDeploymentLogs(
  internalId: string,
): Promise<DeploymentLogItem[]> {
  const entries = await getAllLogEntries(redisClient, internalId);

  return entries
    .filter((entry) => !isCompletionSignal(entry))
    .map(mapStreamEntryToLogItem);
}

async function getDeploymentTerminalStatus(
  internalId: string,
): Promise<"live" | "failed" | null> {
  const [record] = await db
    .select({ status: deployments.status })
    .from(deployments)
    .where(eq(deployments.id, internalId))
    .limit(1);

  if (!record) return null;

  if (record.status === "live" || record.status === "failed") {
    return record.status;
  }

  return null;
}

const MAX_EMPTY_READS = 120;

export async function* streamDeploymentLogs(
  deploymentId: string,
): AsyncGenerator<DeploymentLogEvent> {
  const internalId = await resolveInternalDeploymentId(deploymentId);

  if (!internalId) {
    return;
  }

  // Phase 1: Replay existing entries
  const existingEntries = await getAllLogEntries(redisClient, internalId);
  let lastId = "0-0";

  for (const entry of existingEntries) {
    lastId = entry.id;

    if (isCompletionSignal(entry)) {
      yield {
        type: "complete",
        status: entry.level as "live" | "failed",
      };
      return;
    }

    yield { type: "log", data: mapStreamEntryToLogItem(entry) };
  }

  // Phase 2: Live tail via XREAD BLOCK
  let emptyReads = 0;

  while (emptyReads < MAX_EMPTY_READS) {
    const newEntries = await readLogEntries(
      redisClient,
      internalId,
      lastId,
      5000,
    );

    if (newEntries.length === 0) {
      emptyReads++;

      // Every 6 empty reads (~30 seconds), check if deployment is terminal
      if (emptyReads % 6 === 0) {
        const terminalStatus = await getDeploymentTerminalStatus(internalId);

        if (terminalStatus) {
          yield { type: "complete", status: terminalStatus };
          return;
        }
      }

      continue;
    }

    emptyReads = 0;

    for (const entry of newEntries) {
      lastId = entry.id;

      if (isCompletionSignal(entry)) {
        yield {
          type: "complete",
          status: entry.level as "live" | "failed",
        };
        return;
      }

      yield { type: "log", data: mapStreamEntryToLogItem(entry) };
    }
  }

  // Safety: if we've exhausted empty reads, check DB status and close
  const terminalStatus = await getDeploymentTerminalStatus(internalId);
  yield {
    type: "complete",
    status: terminalStatus ?? "failed",
  };
}
