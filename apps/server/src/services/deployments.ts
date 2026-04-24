import { randomUUID } from "node:crypto";

import { desc, eq, sql } from "drizzle-orm";

import type {
  CreateZipDeploymentInput,
  CreatedDeployment,
  DeploymentDetails,
  DeploymentListItem,
  DeploymentLogItem,
} from "@deeploy/api";
import { deploymentLogs, deployments } from "@deeploy/db";
import type { DeploymentRow, DeploymentSourceType } from "@deeploy/db/types";

import { db } from "../db/client.js";

const STATUS_TO_LOG_LEVEL: Record<string, DeploymentLogItem["cls"]> = {
  live: "success",
  failed: "error",
  building: "info",
  warning: "warn",
};

function formatDuration(durationMs: number | null) {
  if (durationMs === null) {
    return "-";
  }

  return `${(durationMs / 1000).toFixed(2)}s`;
}

function formatStartedAt(startedAt: Date) {
  return startedAt
    .toISOString()
    .replace("T", " ")
    .replace(/:\d{2}\.\d{3}Z$/, " UTC");
}

function mapSourceLabel(sourceType: DeploymentSourceType) {
  return sourceType === "git" ? "GitHub" : "ZIP Upload";
}

function mapCommitLabel(
  sourceType: DeploymentSourceType,
  gitCommitSha: string | null,
) {
  if (sourceType === "zip") {
    return "manual";
  }

  return gitCommitSha ?? "unknown";
}

function mapDeployment(record: DeploymentRow): DeploymentListItem {
  return {
    id: record.displayId,
    project: record.projectName,
    source: mapSourceLabel(record.sourceType),
    branch: record.gitBranch ?? "-",
    status: record.status,
    duration: formatDuration(record.durationMs),
    region: record.region ?? "-",
    startedAt: formatStartedAt(record.startedAt),
    url: record.deployUrl ?? "-",
    commit: mapCommitLabel(record.sourceType, record.gitCommitSha),
    summary: record.summary ?? "",
  };
}

function mapLogTime(startedAt: Date, emittedAt: Date) {
  const elapsedMs = Math.max(emittedAt.getTime() - startedAt.getTime(), 0);

  return `${(elapsedMs / 1000).toFixed(2)}s`;
}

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

async function createDisplayId() {
  const result = await db
    .select({
      nextValue: sql<number>`coalesce(max(cast(substring(${deployments.displayId} from 5) as integer)), 1048) + 1`,
    })
    .from(deployments);

  return `DEP-${result[0]?.nextValue ?? 1049}`;
}

export async function listDeployments() {
  const rows = await db
    .select()
    .from(deployments)
    .orderBy(desc(deployments.startedAt));

  return rows.map(mapDeployment);
}

export async function createZipDeployment(
  input: CreateZipDeploymentInput,
): Promise<CreatedDeployment> {
  const now = new Date();
  const deploymentId = randomUUID();
  const displayId = await createDisplayId();
  const summary = "ZIP upload received and queued for processing.";

  await db.insert(deployments).values({
    id: deploymentId,
    displayId,
    projectName: input.projectName ?? "my-application",
    status: "building",
    sourceType: "zip",
    uploadedFilename: input.originalFilename,
    region: input.region ?? "us-east-1",
    buildCommand: input.buildCommand,
    startCommand: input.startCommand,
    summary,
    startedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(deploymentLogs).values({
    id: randomUUID(),
    deploymentId,
    sequence: 1,
    step: "upload",
    level: "info",
    message: `Upload finalized for ${input.originalFilename}`,
    emittedAt: now,
  });

  return {
    deploymentId: displayId,
    status: "building",
  };
}

export async function getDeploymentById(deploymentId: string) {
  const [record] = await db
    .select()
    .from(deployments)
    .where(eq(deployments.displayId, deploymentId))
    .limit(1);

  if (!record) {
    return null;
  }

  const logs = await db
    .select()
    .from(deploymentLogs)
    .where(eq(deploymentLogs.deploymentId, record.id))
    .orderBy(deploymentLogs.sequence);

  return {
    ...mapDeployment(record),
    logs: logs.map((log) => ({
      time: mapLogTime(record.startedAt, log.emittedAt),
      step: log.step,
      msg: log.message,
      cls: mapLogLevel(log.level || STATUS_TO_LOG_LEVEL[record.status] || ""),
    })),
  } satisfies DeploymentDetails;
}
