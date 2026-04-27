import { randomUUID } from "node:crypto";
import {
  readdir,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, join } from "node:path";

import extractZip from "extract-zip";
import { Queue, Worker, type Job } from "bullmq";

import {
  BUILD_QUEUE_NAME,
  DEPLOY_QUEUE_NAME,
  buildArtifactObjectKey,
  buildImageTag,
  type BuildJobPayload,
  type DeployJobPayload,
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
  redisClient,
  updateDeploymentGitMetadata,
} from "./services/deployments.js";
import { downloadGithubSourceArchive } from "./services/github-source.js";
import { appendFailureLogLines } from "./services/failure-logs.js";
import { archiveDeploymentLogs } from "./services/log-archival.js";
import {
  analyzeAndBuildSource,
  ensureBuilderTooling,
} from "./services/railpack.js";
import { storageService } from "./services/storage.js";

const deployQueue = new Queue<DeployJobPayload>(DEPLOY_QUEUE_NAME, {
  connection: getBuilderQueueConnection(),
});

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

type PreparedSource = {
  sourceDir: string;
  branch?: string;
  commitSha?: string | null;
  sourceLabel: string;
};

async function resolvePreparedSourceRoot(extractedDir: string) {
  const entries = await readdir(extractedDir, { withFileTypes: true });
  const visibleEntries = entries.filter((entry) => entry.name !== "__MACOSX");

  if (visibleEntries.length === 0) {
    throw new Error("Extracted source archive was empty.");
  }

  if (visibleEntries.length === 1 && visibleEntries[0]?.isDirectory()) {
    return join(extractedDir, visibleEntries[0].name);
  }

  return extractedDir;
}

async function prepareZipSource(
  payload: Extract<BuildJobPayload, { sourceType: "zip" }>,
  deploymentId: string,
  workspaceDir: string,
): Promise<PreparedSource> {
  const zipFilePath = join(
    workspaceDir,
    sanitizeFilename(payload.metadata.filename),
  );
  const extractedDir = join(workspaceDir, "source");

  logBuilderEvent("Downloading uploaded source archive", {
    bucket: payload.uploadedObject.bucket,
    deploymentId,
    objectKey: payload.uploadedObject.key,
  });
  await appendDeploymentLog(
    deploymentId,
    "download",
    "info",
    `Downloading ${payload.metadata.filename} into the build workspace.`,
  );
  const uploadedObject = await storageService.downloadUploadedObject(
    payload.uploadedObject.key,
  );
  await writeFile(zipFilePath, uploadedObject.body);

  logBuilderEvent("Extracting uploaded source archive", {
    deploymentId,
    extractedDir,
    zipFilePath,
  });
  await mkdir(extractedDir, { recursive: true });
  await extractZip(zipFilePath, { dir: extractedDir });
  await appendDeploymentLog(
    deploymentId,
    "extract",
    "info",
    `Extracted ${payload.metadata.filename}.`,
  );

  return {
    sourceDir: await resolvePreparedSourceRoot(extractedDir),
    sourceLabel: payload.metadata.filename,
  };
}

async function prepareGitSource(
  payload: Extract<BuildJobPayload, { sourceType: "git" }>,
  deploymentId: string,
  workspaceDir: string,
): Promise<PreparedSource> {
  const zipFilePath = join(workspaceDir, "source.zip");
  const extractedDir = join(workspaceDir, "source");
  await appendDeploymentLog(
    deploymentId,
    "download",
    "info",
    `Downloading source from ${payload.repositoryUrl}.`,
  );
  const source = await downloadGithubSourceArchive(
    payload.repositoryUrl,
    zipFilePath,
  );

  await appendDeploymentLog(
    deploymentId,
    "resolve",
    "info",
    `Resolved source branch: ${source.resolvedBranch}.`,
  );

  await updateDeploymentGitMetadata(deploymentId, {
    gitBranch: source.resolvedBranch,
    gitCommitSha: source.commitSha,
  });

  logBuilderEvent("Extracting GitHub source archive", {
    archiveUrl: source.archiveUrl,
    deploymentId,
    extractedDir,
    zipFilePath,
  });
  await mkdir(extractedDir, { recursive: true });
  await extractZip(zipFilePath, { dir: extractedDir });
  await appendDeploymentLog(
    deploymentId,
    "extract",
    "info",
    `Extracted source archive for ${source.normalizedUrl}.`,
  );

  return {
    branch: source.resolvedBranch,
    commitSha: source.commitSha,
    sourceDir: await resolvePreparedSourceRoot(extractedDir),
    sourceLabel: source.normalizedUrl,
  };
}

async function prepareSource(
  payload: BuildJobPayload,
  deploymentId: string,
  workspaceDir: string,
) {
  if (payload.sourceType === "git") {
    return await prepareGitSource(payload, deploymentId, workspaceDir);
  }

  return await prepareZipSource(payload, deploymentId, workspaceDir);
}

async function runBuildPipeline(
  payload: BuildJobPayload,
  deployment: Awaited<ReturnType<typeof getDeploymentById>>,
  workspaceDir: string,
  source: PreparedSource,
) {
  if (!deployment) {
    throw new Error("Deployment not found.");
  }

  const imageTag = buildImageTag(deployment.projectName, deployment.id);
  const artifactObjectKey = buildArtifactObjectKey(deployment.id);

  logBuilderEvent("Checking builder tooling", {
    buildkitHost: env.BUILDKIT_HOST,
    deploymentId: deployment.id,
  });
  await ensureBuilderTooling();
  await appendDeploymentLog(deployment.id, "analyze", "info", "Analyzing source.");

  logBuilderEvent("Starting Railpack analysis and image build", {
    deploymentId: deployment.id,
    imageTag,
    sourceDir: source.sourceDir,
  });
  const { artifactPath } = await analyzeAndBuildSource(
    source.sourceDir,
    workspaceDir,
    imageTag,
    {
      buildCommand: payload.buildCommand,
      startCommand: payload.startCommand,
    },
    deployment.id,
  );

  await appendDeploymentLog(
    deployment.id,
    "build",
    "info",
    "Build completed successfully.",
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
    "Packaged build output for deployment.",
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

  const deployPayload: DeployJobPayload = {
    deploymentId: deployment.id,
    artifactBucket: uploadedArtifact.bucket,
    artifactObjectKey: uploadedArtifact.key,
    imageTag,
  };

  logBuilderEvent("Enqueuing deploy job", {
    deploymentId: deployment.id,
    imageTag,
  });
  await deployQueue.add("deploy:container", deployPayload, {
    jobId: `deploy-${deployment.id}`,
  });
}

async function processBuildJob(job: Job<BuildJobPayload>) {
  const payload = job.data;

  logBuilderEvent("Received job", {
    attempt: job.attemptsMade + 1,
    deploymentId: payload.deploymentId,
    jobId: job.id,
    sourceType: payload.sourceType,
  });

  const deployment = await getDeploymentById(payload.deploymentId);

  if (!deployment) {
    throw new Error(`Deployment ${payload.deploymentId} not found.`);
  }

  const workspaceDir = await createWorkspace(deployment.id);

  logBuilderEvent("Created build workspace", {
    deploymentId: deployment.id,
    sourceType: payload.sourceType,
    workspaceDir,
  });

  try {
    logBuilderEvent("Marking deployment as building", {
      deploymentId: deployment.id,
    });
    await markDeploymentStatus(
      deployment,
      "building",
      payload.sourceType === "git"
        ? "Preparing repository source for deployment."
        : "Preparing uploaded source archive for deployment.",
    );
    const source = await prepareSource(payload, deployment.id, workspaceDir);
    await runBuildPipeline(payload, deployment, workspaceDir, source);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown builder failure";

    console.error("[builder] Job failed", {
      deploymentId: deployment.id,
      error: message,
      jobId: job.id,
    });

    await appendFailureLogLines(
      deployment.id,
      "build",
      message,
      appendDeploymentLog,
    );
    await markDeploymentFailed(
      deployment,
      payload.sourceType === "git"
        ? "Build failed during GitHub repository processing."
        : "Build failed during ZIP processing.",
    );

    try {
      await publishCompletionSignal(redisClient, deployment.id, "failed");
      await archiveDeploymentLogs(deployment.id);
      logBuilderEvent("Archived deployment logs after failure", {
        deploymentId: deployment.id,
      });
    } catch (archivalError) {
      console.error(
        "[builder] Log archival failed after build failure (non-fatal)",
        {
          deploymentId: deployment.id,
          error:
            archivalError instanceof Error
              ? archivalError.message
              : "Unknown archival error",
        },
      );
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
      await processBuildJob(job);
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
