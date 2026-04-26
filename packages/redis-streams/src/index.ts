import { Redis } from "ioredis";

export type RedisConnectionOpts = {
  host: string;
  port: number;
  db: number;
};

export type LogEntryFields = {
  step: string;
  level: string;
  message: string;
  emittedAt: string;
};

export type StreamLogEntry = LogEntryFields & {
  id: string;
};

const COMPLETION_STEP = "__complete__";

export function createRedisClient(opts: RedisConnectionOpts) {
  return new Redis({
    host: opts.host,
    port: opts.port,
    db: opts.db,
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });
}

export function streamKeyForDeployment(deploymentId: string) {
  return `deployment-logs:${deploymentId}`;
}

export async function addLogEntry(
  redis: Redis,
  deploymentId: string,
  entry: LogEntryFields,
) {
  const key = streamKeyForDeployment(deploymentId);

  await redis.xadd(
    key,
    "*",
    "step",
    entry.step,
    "level",
    entry.level,
    "message",
    entry.message,
    "emittedAt",
    entry.emittedAt,
  );
}

export async function readLogEntries(
  redis: Redis,
  deploymentId: string,
  lastId = "0-0",
  blockMs = 5000,
): Promise<StreamLogEntry[]> {
  const key = streamKeyForDeployment(deploymentId);

  const result = await redis.xread(
    "COUNT",
    100,
    "BLOCK",
    blockMs,
    "STREAMS",
    key,
    lastId,
  );

  if (!result) {
    return [];
  }

  const entries: StreamLogEntry[] = [];

  for (const [, messages] of result) {
    for (const [id, fields] of messages) {
      const fieldMap: Record<string, string> = {};

      for (let i = 0; i < fields.length; i += 2) {
        const fieldKey = fields[i];
        const fieldValue = fields[i + 1];

        if (fieldKey !== undefined && fieldValue !== undefined) {
          fieldMap[fieldKey] = fieldValue;
        }
      }

      entries.push({
        id,
        step: fieldMap.step ?? "",
        level: fieldMap.level ?? "",
        message: fieldMap.message ?? "",
        emittedAt: fieldMap.emittedAt ?? "",
      });
    }
  }

  return entries;
}

export async function getAllLogEntries(
  redis: Redis,
  deploymentId: string,
): Promise<StreamLogEntry[]> {
  const key = streamKeyForDeployment(deploymentId);

  const result = await redis.xrange(key, "-", "+");

  return result.map(([id, fields]) => {
    const fieldMap: Record<string, string> = {};

    for (let i = 0; i < fields.length; i += 2) {
      const fieldKey = fields[i];
      const fieldValue = fields[i + 1];

      if (fieldKey !== undefined && fieldValue !== undefined) {
        fieldMap[fieldKey] = fieldValue;
      }
    }

    return {
      id,
      step: fieldMap.step ?? "",
      level: fieldMap.level ?? "",
      message: fieldMap.message ?? "",
      emittedAt: fieldMap.emittedAt ?? "",
    };
  });
}

export async function deleteStream(redis: Redis, deploymentId: string) {
  const key = streamKeyForDeployment(deploymentId);
  await redis.del(key);
}

export async function setStreamTTL(
  redis: Redis,
  deploymentId: string,
  ttlSeconds: number,
) {
  const key = streamKeyForDeployment(deploymentId);
  await redis.expire(key, ttlSeconds);
}

export async function publishCompletionSignal(
  redis: Redis,
  deploymentId: string,
  status: "live" | "failed",
) {
  await addLogEntry(redis, deploymentId, {
    step: COMPLETION_STEP,
    level: status,
    message: `Build ${status === "live" ? "completed successfully" : "failed"}.`,
    emittedAt: new Date().toISOString(),
  });
}

export function isCompletionSignal(entry: StreamLogEntry) {
  return entry.step === COMPLETION_STEP;
}

export { COMPLETION_STEP };
