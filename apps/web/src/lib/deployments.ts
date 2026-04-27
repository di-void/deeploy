type DeploymentStatus = "queued" | "live" | "failed" | "building" | "deploying" | "warning";

export const deploymentStatusLabel = {
  queued: "Queued",
  live: "Live",
  failed: "Failed",
  building: "Building",
  deploying: "Deploying",
  warning: "Warning",
} as const satisfies Record<DeploymentStatus, string>;

export const deploymentStatusTextClass = {
  queued: "text-info",
  live: "text-success",
  failed: "text-error",
  building: "text-info",
  deploying: "text-info",
  warning: "text-warn",
} as const satisfies Record<DeploymentStatus, string>;

export function getDeploymentCounts(
  records: Array<{
    status: DeploymentStatus;
  }>,
) {
  return {
    total: records.length,
    live: records.filter((deployment) => deployment.status === "live").length,
    failed: records.filter((deployment) => deployment.status === "failed")
      .length,
    active: records.filter(
      (deployment) =>
        deployment.status === "queued" ||
        deployment.status === "building" ||
        deployment.status === "deploying",
    ).length,
  };
}
