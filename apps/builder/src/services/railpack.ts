import { basename, join } from "node:path";

import { env } from "../env.js";
import { runCommand } from "../utils/command.js";

const OCI_ARTIFACT_FILENAME = "image.oci.tar";
const RAILPACK_PLAN_FILENAME = "railpack-plan.json";
const DEFAULT_RAILPACK_FRONTEND_IMAGE = "ghcr.io/railwayapp/railpack-frontend";

const buildkitEnv = { BUILDKIT_HOST: env.BUILDKIT_HOST };

export async function ensureBuilderTooling() {
  await runCommand({
    command: "railpack",
    args: ["--version"],
    cwd: process.cwd(),
    env: buildkitEnv,
    logPrefix: "[builder:railpack]",
  });

  await runCommand({
    command: "buildctl",
    args: ["--version"],
    cwd: process.cwd(),
    env: buildkitEnv,
    logPrefix: "[builder:buildctl]",
  });
}

export async function analyzeAndBuildSource(
  sourceDir: string,
  workspaceDir: string,
  imageTag: string,
  overrides: { buildCommand?: string; startCommand?: string },
): Promise<{ artifactPath: string }> {
  const planPath = join(workspaceDir, RAILPACK_PLAN_FILENAME);
  const artifactPath = join(workspaceDir, OCI_ARTIFACT_FILENAME);

  const prepareArgs = ["prepare", sourceDir, "--plan-out", planPath];

  if (overrides.buildCommand) {
    prepareArgs.push("--build-cmd", overrides.buildCommand);
  }

  if (overrides.startCommand) {
    prepareArgs.push("--start-cmd", overrides.startCommand);
  }

  await runCommand({
    command: "railpack",
    args: prepareArgs,
    cwd: workspaceDir,
    env: buildkitEnv,
    logPrefix: "[builder:railpack prepare]",
  });

  await runCommand({
    command: "buildctl",
    args: [
      "--addr",
      env.BUILDKIT_HOST,
      "build",
      "--frontend",
      "gateway.v0",
      "--local",
      `context=${sourceDir}`,
      "--local",
      `dockerfile=${workspaceDir}`,
      "--opt",
      `filename=${basename(planPath)}`,
      "--opt",
      `source=${DEFAULT_RAILPACK_FRONTEND_IMAGE}`,
      "--output",
      `type=oci,dest=${artifactPath},name=${imageTag}`,
      "--progress",
      "plain",
    ],
    cwd: workspaceDir,
    env: buildkitEnv,
    logPrefix: "[builder:buildctl build]",
  });

  return { artifactPath };
}
