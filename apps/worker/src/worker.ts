import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { Worker, type Job } from "bullmq";

import { DEPLOY_QUEUE_NAME, type DeployJobPayload } from "@deeploy/build";
import { publishCompletionSignal } from "@deeploy/redis-streams";

import { env } from "./env.js";
import { getWorkerQueueConnection } from "./queue.js";
import {
  appendDeploymentLog,
  getDeploymentById,
  markDeploymentFailed,
  markDeploymentLive,
  redisClient,
} from "./services/deployments.js";
import { archiveDeploymentLogs } from "./services/log-archival.js";
import { loadImage, removeContainer, runContainer } from "./services/docker.js";
import { addRoute } from "./services/caddy.js";
import { storageService } from "./services/storage.js";

function logWorkerEvent(message: string, context?: Record<string, unknown>) {
  if (context) {
    console.log(`[worker] ${message}`, context);
    return;
  }
  console.log(`[worker] ${message}`);
}

async function createWorkspace(deploymentId: string) {
  await mkdir(env.TEMP_WORKDIR, { recursive: true });
  return await mkdtemp(join(env.TEMP_WORKDIR, `${deploymentId}-`));
}

async function processDeployJob(job: Job<DeployJobPayload>) {
  const { deploymentId, artifactObjectKey, imageTag } = job.data;

  logWorkerEvent("Received deploy job", {
    deploymentId,
    imageTag,
    jobId: job.id,
  });

  const deployment = await getDeploymentById(deploymentId);

  if (!deployment) {
    throw new Error(`Deployment ${deploymentId} not found.`);
  }

  const workspaceDir = await createWorkspace(deploymentId);
  const containerName = `deeploy-${deploymentId}`;
  let containerStarted = false;

  try {
    logWorkerEvent("Downloading OCI artifact", {
      artifactObjectKey,
      deploymentId,
    });
    const artifact = await storageService.downloadBuildArtifact(artifactObjectKey);
    const tarPath = join(workspaceDir, "image.oci.tar");
    await writeFile(tarPath, artifact.body);

    logWorkerEvent("Loading image into Docker", { deploymentId, imageTag });
    await loadImage(tarPath);

    logWorkerEvent("Starting container", {
      containerName,
      deploymentId,
      imageTag,
      network: env.DOCKER_NETWORK,
    });
    await runContainer(containerName, imageTag, env.DOCKER_NETWORK, env.DEPLOYED_APP_PORT);
    containerStarted = true;

    logWorkerEvent("Registering Caddy route", {
      containerName,
      deploymentId,
    });
    await addRoute(deploymentId, containerName, env.DEPLOYED_APP_PORT);

    const deployUrl = `http://${deploymentId}.localhost`;

    logWorkerEvent("Marking deployment live", { deploymentId, deployUrl });
    await markDeploymentLive(deployment, deployUrl);
    await appendDeploymentLog(
      deploymentId,
      "deploy",
      "success",
      `Deployment is live at ${deployUrl}`,
    );
    await publishCompletionSignal(redisClient, deploymentId, "live");

    try {
      await archiveDeploymentLogs(deploymentId);
    } catch (archivalError) {
      console.error("[worker] Log archival failed (non-fatal)", {
        deploymentId,
        error: archivalError instanceof Error ? archivalError.message : "Unknown archival error",
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown deploy failure";

    console.error("[worker] Deploy job failed", {
      deploymentId,
      error: message,
      jobId: job.id,
    });

    await appendDeploymentLog(deploymentId, "deploy", "error", message);
    await markDeploymentFailed(deployment, "Failed to start the deployment container.");
    await publishCompletionSignal(redisClient, deploymentId, "failed");

    try {
      await archiveDeploymentLogs(deploymentId);
    } catch {
      // non-fatal
    }

    if (containerStarted) {
      await removeContainer(containerName);
    }

    throw error;
  } finally {
    await rm(workspaceDir, { recursive: true, force: true });
  }
}

export async function startWorker() {
  const worker = new Worker<DeployJobPayload>(
    DEPLOY_QUEUE_NAME,
    async (job) => {
      await processDeployJob(job);
    },
    {
      connection: getWorkerQueueConnection(),
      concurrency: 3,
    },
  );

  worker.on("active", (job) => {
    logWorkerEvent("Job is active", {
      deploymentId: job.data.deploymentId,
      jobId: job.id,
    });
  });

  worker.on("completed", (job) => {
    logWorkerEvent("Job completed", {
      deploymentId: job.data.deploymentId,
      jobId: job.id,
    });
  });

  worker.on("failed", (job, error) => {
    console.error("[worker] Worker reported job failure", {
      deploymentId: job?.data.deploymentId,
      error: error.message,
      jobId: job?.id,
    });
  });

  worker.on("error", (error) => {
    console.error("[worker] Worker error", { error: error.message });
  });

  return worker;
}
