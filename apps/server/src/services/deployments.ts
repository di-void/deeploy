import { randomUUID } from "node:crypto";

import { desc, eq } from "drizzle-orm";

import type {
  CreateGitDeploymentInput,
  CreateZipDeploymentInput,
  CreatedDeployment,
  DeploymentDetails,
  DeploymentListItem,
  DeploymentLogItem,
} from "@deeploy/api";
import {
  normalizeArchivedDeploymentLogRecord,
  parseGithubRepoUrl,
  toDeploymentLogItem,
  type GitBuildJobPayload,
  type ZipBuildJobPayload,
} from "@deeploy/build";
import { deployments } from "@deeploy/db";
import type { DeploymentRow, DeploymentSourceType } from "@deeploy/db/types";

import { db } from "../db/client.js";
import { buildQueue } from "../queue/build-queue.js";
import {
  appendDeploymentLog as appendStreamLog,
  getCurrentDeploymentLogs,
} from "./deployment-logs.js";
import { storageService } from "./storage.js";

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
    .replace(/\.\d{3}Z$/, " UTC");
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

function createDisplayId() {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = randomUUID().slice(0, 6).toUpperCase();

  return `DEP-${timestampPart}-${randomPart}`;
}

function deriveProjectNameFromRepoUrl(url: string) {
  try {
    const pathname = new URL(url).pathname.split("/").filter(Boolean);
    const repoName = pathname[pathname.length - 1];

    if (!repoName) {
      return "my-application";
    }

    return repoName.replace(/\.git$/i, "") || "my-application";
  } catch {
    return "my-application";
  }
}

export async function listDeployments() {
  try {
    const rows = await db
      .select()
      .from(deployments)
      .orderBy(desc(deployments.startedAt));

    return rows.map(mapDeployment);
  } catch (error) {
    console.error("an error occurred", { error });
    throw error;
  }
}

export async function createZipDeployment(
  input: CreateZipDeploymentInput,
): Promise<CreatedDeployment> {
  try {
    const now = new Date();
    const deploymentId = randomUUID();
    const displayId = createDisplayId();
    const summary = "ZIP upload received and queued for processing.";
    const jobPayload: ZipBuildJobPayload = {
      deploymentId,
      sourceType: "zip",
      uploadedObject: {
        bucket: storageService.uploadBucket,
        key: input.objectKey,
      },
      metadata: {
        filename: input.originalFilename,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
      },
      buildCommand: input.buildCommand,
      startCommand: input.startCommand,
    };

    await db.transaction(async (tx) => {
      await tx.insert(deployments).values({
        id: deploymentId,
        displayId,
        projectName: input.projectName ?? "my-application",
        status: "queued",
        sourceType: "zip",
        uploadedFilename: input.originalFilename,
        uploadedObjectKey: input.objectKey,
        uploadedBucket: storageService.uploadBucket,
        uploadedContentType: input.contentType,
        uploadedSizeBytes: input.sizeBytes,
        region: input.region ?? "us-east-1",
        buildCommand: input.buildCommand,
        startCommand: input.startCommand,
        summary,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    });

    await appendStreamLog(
      deploymentId,
      "upload",
      "info",
      `Upload finalized for ${input.originalFilename}`,
      now.toISOString(),
    );

    try {
      await buildQueue.add("build:zip", jobPayload, {
        jobId: deploymentId,
      });

      await appendStreamLog(
        deploymentId,
        "queue",
        "info",
        `Build job queued for ${input.originalFilename}`,
      );
    } catch (error) {
      const failedAt = new Date();
      const errorMessage =
        error instanceof Error ? error.message : "Unknown queue error";

      await db
        .update(deployments)
        .set({
          status: "failed",
          summary: "ZIP upload could not be queued for build processing.",
          finishedAt: failedAt,
          durationMs: failedAt.getTime() - now.getTime(),
          updatedAt: failedAt,
        })
        .where(eq(deployments.id, deploymentId));

      await appendStreamLog(
        deploymentId,
        "queue",
        "error",
        `Failed to enqueue build job: ${errorMessage}`,
        failedAt.toISOString(),
      );

      throw new Error("Failed to queue deployment build job.", {
        cause: error,
      });
    }

    return {
      deploymentId: displayId,
      status: "queued",
    };
  } catch (error) {
    console.log("An error occurred", { error });
    throw error;
  }
}

export async function createGitDeployment(
  input: CreateGitDeploymentInput,
): Promise<CreatedDeployment> {
  const parsedRepo = parseGithubRepoUrl(input.url);

  if (!parsedRepo) {
    throw new Error("Enter a valid public GitHub repository URL.");
  }

  const normalizedUrl = parsedRepo.normalizedUrl;
  const now = new Date();
  const deploymentId = randomUUID();
  const displayId = createDisplayId();
  const projectName =
    input.projectName ?? deriveProjectNameFromRepoUrl(normalizedUrl);
  const summary = "GitHub repository received and queued for processing.";
  const jobPayload: GitBuildJobPayload = {
    deploymentId,
    sourceType: "git",
    repositoryUrl: normalizedUrl,
  };

  await db.transaction(async (tx) => {
    await tx.insert(deployments).values({
      id: deploymentId,
      displayId,
      projectName,
      status: "queued",
      sourceType: "git",
      gitRepoUrl: normalizedUrl,
      gitBranch: null,
      gitCommitSha: null,
      region: input.region ?? "us-east-1",
      summary,
      startedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  });

  await appendStreamLog(
    deploymentId,
    "queue",
    "info",
    `Repository intake finalized for ${normalizedUrl}`,
    now.toISOString(),
  );

  try {
    await buildQueue.add("build:git", jobPayload, {
      jobId: deploymentId,
    });

    await appendStreamLog(
      deploymentId,
      "queue",
      "info",
      `Build job queued for ${normalizedUrl}`,
    );
  } catch (error) {
    const failedAt = new Date();
    const errorMessage =
      error instanceof Error ? error.message : "Unknown queue error";

    await db
      .update(deployments)
      .set({
        status: "failed",
        summary: "GitHub repository could not be queued for build processing.",
        finishedAt: failedAt,
        durationMs: failedAt.getTime() - now.getTime(),
        updatedAt: failedAt,
      })
      .where(eq(deployments.id, deploymentId));

    await appendStreamLog(
      deploymentId,
      "queue",
      "error",
      `Failed to enqueue build job: ${errorMessage}`,
      failedAt.toISOString(),
    );

    throw new Error("Failed to queue deployment build job.", {
      cause: error,
    });
  }

  return {
    deploymentId: displayId,
    status: "queued",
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

  let logs: DeploymentLogItem[];

  if (record.logFileObjectKey && record.logFileBucket) {
    // Fetch archived logs from MinIO
    const logFile = await storageService.downloadLogFile(record.logFileObjectKey);
    const content = logFile.body.toString("utf-8");

    logs = content
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const parsed = JSON.parse(line) as {
          emittedAt?: string;
          time?: string;
          step: string;
          level: string;
          message: string;
        };

        return toDeploymentLogItem(normalizeArchivedDeploymentLogRecord(parsed));
      });
  } else {
    logs = await getCurrentDeploymentLogs(record.id);
  }

  return {
    ...mapDeployment(record),
    logs,
  } satisfies DeploymentDetails;
}
