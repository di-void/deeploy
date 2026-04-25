import { eq } from "drizzle-orm";

import type { DeploymentLogEvent, DeploymentLogItem } from "@deeploy/api";
import { deployments } from "@deeploy/db";
import {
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

// TODO: make sure all streamed logs is what is archived for replay
// TODO: remove deploy logs table and only depend on archive and stream
// TODO: implement git url flow
// TODO: update dockerfile to make sure every stage is only copying the files it needs (e.g server shouldn't have web)
// TODO: clean up frontend and backend codebase to follow good conventions
function mapLogLevel(level: string): DeploymentLogItem["cls"] {
  switch (level) {
    case "success":
    case "warn":
    case "error":
    case "info":
      return level;
    default:
      return "";
  }
}

function mapStreamEntryToLogItem(entry: StreamLogEntry): DeploymentLogItem {
  return {
    time: entry.emittedAt.replace("T", " ").replace(/\.\d{3}Z$/, " UTC"),
    step: entry.step,
    msg: entry.message,
    cls: mapLogLevel(entry.level),
  };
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

async function isDeploymentTerminal(internalId: string): Promise<boolean> {
  const [record] = await db
    .select({ status: deployments.status })
    .from(deployments)
    .where(eq(deployments.id, internalId))
    .limit(1);

  if (!record) return true;

  return record.status === "live" || record.status === "failed";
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
        const terminal = await isDeploymentTerminal(internalId);

        if (terminal) {
          yield { type: "complete", status: "live" };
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
  const terminal = await isDeploymentTerminal(internalId);
  yield {
    type: "complete",
    status: terminal ? "live" : "failed",
  };
}
