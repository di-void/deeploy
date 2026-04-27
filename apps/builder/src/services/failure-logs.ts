import type { DeploymentLogLevel } from "@deeploy/db";

export function splitFailureLogLines(message: string) {
  return message
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export async function appendFailureLogLines(
  deploymentId: string,
  step: string,
  message: string,
  appendLog: (
    deploymentId: string,
    step: string,
    level: DeploymentLogLevel,
    message: string,
  ) => Promise<unknown>,
) {
  for (const line of splitFailureLogLines(message)) {
    await appendLog(deploymentId, step, "error", line);
  }
}
