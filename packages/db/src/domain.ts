export type DeploymentStatus =
  | "queued"
  | "building"
  | "deploying"
  | "live"
  | "failed"
  | "warning";

export type DeploymentSourceType = "git" | "zip";

export type DeploymentLogLevel = "success" | "warn" | "error" | "info";
