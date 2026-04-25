import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import extractZip from "extract-zip";
import { Worker, type Job } from "bullmq";

import {
  BUILD_QUEUE_NAME,
  buildArtifactObjectKey,
  buildImageTag,
  type BuildJobPayload,
  type ZipBuildJobPayload,
} from "@deeploy/build";

import { publishCompletionSignal } from "@deeploy/redis-streams";

import { env } from "./env.js";
import { getBuilderQueueConnection } from "./queue.js";
import {
  appendDeploymentLog,
  getDeploymentById,
  markDeploymentFailed,
  markDeploymentStatus,
  markDeploymentSuccess,
  redisStreamClient,
} from "./services/deployments.js";
import { archiveDeploymentLogs } from "./services/log-archival.js";
import { analyzeAndBuildSource, ensureBuilderTooling } from "./services/railpack.js";
import { storageService } from "./services/storage.js";

function logBuilderEvent(message: string, context?: Record<string, unknown>) {
  if (context) {
    console.log(`[builder] ${message}`, context);
    return;
  }

  console.log(`[builder] ${message}`);
}

function sanitizeFilename(filename: string) {
  const candidate = basename(filename).trim();

  return candidate.length > 0 ? candidate : `${randomUUID()}.zip`;
}

async function createWorkspace(deploymentId: string) {
  await mkdir(env.TEMP_WORKDIR, { recursive: true });
  return await mkdtemp(join(env.TEMP_WORKDIR, `${deploymentId}-`));
}

async function processZipJob(job: Job<BuildJobPayload>) {
  const payload = job.data;

  logBuilderEvent("Received job", {
    attempt: job.attemptsMade + 1,
    deploymentId: payload.deploymentId,
    jobId: job.id,
    sourceType: payload.sourceType,
  });

  if (payload.sourceType !== "zip") {
    throw new Error(`Unsupported build source type: ${payload.sourceType}`);
  }

  const deployment = await getDeploymentById(payload.deploymentId);

  if (!deployment) {
    throw new Error(`Deployment ${payload.deploymentId} not found.`);
  }

  const workspaceDir = await createWorkspace(deployment.id);
  const zipFilePath = join(workspaceDir, sanitizeFilename(payload.metadata.filename));
  const extractedDir = join(workspaceDir, "source");
  const imageTag = buildImageTag(deployment.projectName, deployment.id);
  const artifactObjectKey = buildArtifactObjectKey(deployment.id);

  logBuilderEvent("Created build workspace", {
    artifactObjectKey,
    deploymentId: deployment.id,
    imageTag,
    workspaceDir,
  });

  try {
    logBuilderEvent("Marking deployment as building", {
      deploymentId: deployment.id,
    });
    await markDeploymentStatus(
      deployment,
      "building",
      "Build worker started processing the uploaded ZIP archive.",
    );
    await appendDeploymentLog(deployment.id, "build", "info", "Builder job claimed from the queue.");

    logBuilderEvent("Downloading uploaded source archive", {
      bucket: payload.uploadedObject.bucket,
      deploymentId: deployment.id,
      objectKey: payload.uploadedObject.key,
    });
    const uploadedObject = await storageService.downloadUploadedObject(
      payload.uploadedObject.key,
    );
    await writeFile(zipFilePath, uploadedObject.body);
    await appendDeploymentLog(
      deployment.id,
      "download",
      "info",
      `Downloaded source archive from ${uploadedObject.bucket}/${uploadedObject.key}.`,
    );

    logBuilderEvent("Extracting source archive", {
      deploymentId: deployment.id,
      extractedDir,
      zipFilePath,
    });
    await mkdir(extractedDir, { recursive: true });
    await extractZip(zipFilePath, { dir: extractedDir });
    await appendDeploymentLog(
      deployment.id,
      "extract",
      "info",
      `Extracted ${payload.metadata.filename} into the build workspace.`,
    );

    logBuilderEvent("Checking builder tooling", {
      buildkitHost: env.BUILDKIT_HOST,
      deploymentId: deployment.id,
    });
    await ensureBuilderTooling();
    await appendDeploymentLog(
      deployment.id,
      "analyze",
      "info",
      "Railpack CLI and BuildKit client are available.",
    );

    logBuilderEvent("Starting Railpack analysis and image build", {
      deploymentId: deployment.id,
      imageTag,
      sourceDir: extractedDir,
    });
    const { artifactPath } = await analyzeAndBuildSource(
      extractedDir,
      workspaceDir,
      imageTag,
      {
        buildCommand: payload.buildCommand,
        startCommand: payload.startCommand,
      },
    );

    await appendDeploymentLog(
      deployment.id,
      "build",
      "info",
      `Built OCI image ${imageTag} with Railpack and BuildKit.`,
    );

    logBuilderEvent("Uploading OCI artifact", {
      artifactObjectKey,
      artifactPath,
      deploymentId: deployment.id,
    });
    const artifactBody = await readFile(artifactPath);
    const artifactStats = await stat(artifactPath);
    const uploadedArtifact = await storageService.uploadBuildArtifact({
      body: artifactBody,
      contentType: "application/vnd.oci.image.layer.v1.tar",
      objectKey: artifactObjectKey,
      sizeBytes: artifactStats.size,
    });

    await appendDeploymentLog(
      deployment.id,
      "artifact",
      "success",
      `Uploaded OCI artifact to ${uploadedArtifact.bucket}/${uploadedArtifact.key}.`,
    );

    logBuilderEvent("Marking deployment as successful", {
      artifactBucket: uploadedArtifact.bucket,
      artifactKey: uploadedArtifact.key,
      deploymentId: deployment.id,
    });
    await markDeploymentSuccess(
      deployment,
      "Build completed successfully and OCI artifact is ready.",
      {
        artifactBucket: uploadedArtifact.bucket,
        artifactContentType: uploadedArtifact.contentType,
        artifactObjectKey: uploadedArtifact.key,
        artifactSizeBytes: uploadedArtifact.sizeBytes,
        imageDigest: uploadedArtifact.etag,
        imageTag,
      },
    );

    try {
      await publishCompletionSignal(redisStreamClient, deployment.id, "live");
      await archiveDeploymentLogs(deployment.id);
      logBuilderEvent("Archived deployment logs", { deploymentId: deployment.id });
    } catch (archivalError) {
      console.error("[builder] Log archival failed (non-fatal)", {
        deploymentId: deployment.id,
        error: archivalError instanceof Error ? archivalError.message : "Unknown archival error",
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown builder failure";

    console.error("[builder] Job failed", {
      deploymentId: deployment.id,
      error: message,
      jobId: job.id,
    });

    await appendDeploymentLog(deployment.id, "build", "error", message);
    await markDeploymentFailed(deployment, "Build failed during ZIP processing.");

    try {
      await publishCompletionSignal(redisStreamClient, deployment.id, "failed");
      await archiveDeploymentLogs(deployment.id);
      logBuilderEvent("Archived deployment logs after failure", { deploymentId: deployment.id });
    } catch (archivalError) {
      console.error("[builder] Log archival failed after build failure (non-fatal)", {
        deploymentId: deployment.id,
        error: archivalError instanceof Error ? archivalError.message : "Unknown archival error",
      });
    }

    throw error;
  } finally {
    logBuilderEvent("Cleaning up build workspace", {
      deploymentId: deployment.id,
      workspaceDir,
    });
    await rm(workspaceDir, { recursive: true, force: true });
  }
}

export async function startBuilderWorker() {
  const worker = new Worker<BuildJobPayload>(
    BUILD_QUEUE_NAME,
    async (job) => {
      await processZipJob(job);
    },
    {
      connection: getBuilderQueueConnection(),
      concurrency: 1,
    },
  );

  worker.on("active", (job) => {
    logBuilderEvent("Job is active", {
      deploymentId: job.data.deploymentId,
      jobId: job.id,
    });
  });

  worker.on("completed", (job) => {
    logBuilderEvent("Job completed", {
      deploymentId: job.data.deploymentId,
      jobId: job.id,
    });
  });

  worker.on("failed", (job, error) => {
    console.error("[builder] Worker reported job failure", {
      deploymentId: job?.data.deploymentId,
      error: error.message,
      jobId: job?.id,
    });
  });

  worker.on("error", (error) => {
    console.error("[builder] Worker error", {
      error: error.message,
    });
  });

  return worker;
}
