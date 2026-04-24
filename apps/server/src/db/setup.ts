import { randomUUID } from "node:crypto";

import { deploymentLogs, deployments } from "@deeploy/db";
import type {
  DeploymentLogLevel,
  DeploymentSourceType,
  DeploymentStatus,
} from "@deeploy/db/types";
import { count } from "drizzle-orm";

import { db } from "./client.js";

type SeedDeployment = {
  displayId: string;
  projectName: string;
  status: DeploymentStatus;
  sourceType: DeploymentSourceType;
  gitRepoUrl: string | null;
  gitBranch: string | null;
  gitCommitSha: string | null;
  uploadedFilename: string | null;
  region: string;
  buildCommand: string;
  startCommand: string;
  deployUrl: string | null;
  summary: string;
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
  logs: Array<{
    sequence: number;
    step: string;
    level: "" | DeploymentLogLevel;
    message: string;
    offsetMs: number;
  }>;
};

const seedDeployments: SeedDeployment[] = [
  {
    displayId: "DEP-1048",
    projectName: "my-application",
    status: "live",
    sourceType: "git",
    gitRepoUrl: "https://github.com/user/my-application",
    gitBranch: "main",
    gitCommitSha: "9f8c21a",
    uploadedFilename: null,
    region: "us-east-1",
    buildCommand: "pnpm build",
    startCommand: "pnpm start",
    deployUrl: "https://my-app-1048.deeploy.run",
    summary: "Production rollout completed after asset upload and health checks.",
    startedAt: new Date("2026-04-23T09:18:00Z"),
    finishedAt: new Date("2026-04-23T09:18:07.840Z"),
    durationMs: 7840,
    logs: [
      { sequence: 1, step: "clone", level: "", message: "Repository fetched from origin/main", offsetMs: 80 },
      { sequence: 2, step: "install", level: "info", message: "pnpm install --frozen-lockfile", offsetMs: 460 },
      { sequence: 3, step: "install", level: "", message: "Resolved 847 packages", offsetMs: 2110 },
      { sequence: 4, step: "build", level: "info", message: "pnpm build", offsetMs: 3280 },
      { sequence: 5, step: "build", level: "", message: "vite v7.3.2 building client environment for production", offsetMs: 5640 },
      { sequence: 6, step: "deploy", level: "", message: "Artifacts uploaded to us-east-1 edge", offsetMs: 6420 },
      { sequence: 7, step: "health", level: "success", message: "Health check passed", offsetMs: 7840 },
    ],
  },
  {
    displayId: "DEP-1047",
    projectName: "my-application",
    status: "warning",
    sourceType: "zip",
    gitRepoUrl: null,
    gitBranch: "release/candidate",
    gitCommitSha: null,
    uploadedFilename: "release-candidate.zip",
    region: "eu-west-1",
    buildCommand: "webpack --mode production",
    startCommand: "npm start",
    deployUrl: "https://my-app-1047.deeploy.run",
    summary: "Deployment passed with a bundle size warning during the build step.",
    startedAt: new Date("2026-04-22T17:42:00Z"),
    finishedAt: new Date("2026-04-22T17:42:11.320Z"),
    durationMs: 11320,
    logs: [
      { sequence: 1, step: "extract", level: "", message: "Archive unpacked", offsetMs: 110 },
      { sequence: 2, step: "install", level: "info", message: "npm install", offsetMs: 890 },
      { sequence: 3, step: "build", level: "", message: "webpack --mode production", offsetMs: 4370 },
      { sequence: 4, step: "build", level: "warn", message: "asset main.js 612 KiB [emitted]", offsetMs: 8930 },
      { sequence: 5, step: "build", level: "warn", message: "WARNING bundle size exceeds recommended limit", offsetMs: 9240 },
      { sequence: 6, step: "deploy", level: "", message: "Deployment uploaded to eu-west-1", offsetMs: 10770 },
      { sequence: 7, step: "health", level: "success", message: "Release promoted to live", offsetMs: 11320 },
    ],
  },
  {
    displayId: "DEP-1046",
    projectName: "my-application",
    status: "failed",
    sourceType: "git",
    gitRepoUrl: "https://github.com/user/my-application",
    gitBranch: "feat/dashboard-nav",
    gitCommitSha: "3b72d10",
    uploadedFilename: null,
    region: "us-east-1",
    buildCommand: "pnpm build",
    startCommand: "pnpm start",
    deployUrl: null,
    summary: "Build failed because the production bundle referenced a missing asset.",
    startedAt: new Date("2026-04-22T11:05:00Z"),
    finishedAt: new Date("2026-04-22T11:05:04.910Z"),
    durationMs: 4910,
    logs: [
      { sequence: 1, step: "clone", level: "", message: "Repository fetched from origin/feat/dashboard-nav", offsetMs: 90 },
      { sequence: 2, step: "install", level: "info", message: "pnpm install --frozen-lockfile", offsetMs: 710 },
      { sequence: 3, step: "build", level: "info", message: "pnpm build", offsetMs: 2890 },
      { sequence: 4, step: "build", level: "error", message: "Could not resolve ./assets/nav-logo.svg", offsetMs: 4310 },
      { sequence: 5, step: "build", level: "error", message: "Build exited with code 1", offsetMs: 4910 },
    ],
  },
  {
    displayId: "DEP-1045",
    projectName: "my-application",
    status: "building",
    sourceType: "git",
    gitRepoUrl: "https://github.com/user/my-application",
    gitBranch: "main",
    gitCommitSha: "1ca0ee2",
    uploadedFilename: null,
    region: "ap-south-1",
    buildCommand: "pnpm build",
    startCommand: "pnpm start",
    deployUrl: null,
    summary: "Install and build steps are still in progress for the active release.",
    startedAt: new Date("2026-04-21T21:27:00Z"),
    finishedAt: null,
    durationMs: 2140,
    logs: [
      { sequence: 1, step: "clone", level: "", message: "Repository fetched from origin/main", offsetMs: 60 },
      { sequence: 2, step: "install", level: "info", message: "pnpm install --frozen-lockfile", offsetMs: 480 },
      { sequence: 3, step: "install", level: "", message: "Linked workspace packages", offsetMs: 1730 },
      { sequence: 4, step: "build", level: "info", message: "Waiting for build output...", offsetMs: 2140 },
    ],
  },
];

export async function seedDatabase() {
  const result = await db
    .select({ value: count() })
    .from(deployments);

  const deploymentCount = result[0]?.value ?? 0;

  if (deploymentCount > 0) {
    return;
  }

  for (const seed of seedDeployments) {
    const deploymentId = randomUUID();

    await db.insert(deployments).values({
      id: deploymentId,
      displayId: seed.displayId,
      projectName: seed.projectName,
      status: seed.status,
      sourceType: seed.sourceType,
      gitRepoUrl: seed.gitRepoUrl,
      gitBranch: seed.gitBranch,
      gitCommitSha: seed.gitCommitSha,
      uploadedFilename: seed.uploadedFilename,
      region: seed.region,
      buildCommand: seed.buildCommand,
      startCommand: seed.startCommand,
      deployUrl: seed.deployUrl,
      summary: seed.summary,
      startedAt: seed.startedAt,
      finishedAt: seed.finishedAt,
      durationMs: seed.durationMs,
      createdAt: seed.startedAt,
      updatedAt: seed.finishedAt ?? seed.startedAt,
    });

    await db.insert(deploymentLogs).values(
      seed.logs.map((log) => ({
        id: randomUUID(),
        deploymentId,
        sequence: log.sequence,
        step: log.step,
        level: log.level || "info",
        message: log.message,
        emittedAt: new Date(seed.startedAt.getTime() + log.offsetMs),
      })),
    );
  }
}
