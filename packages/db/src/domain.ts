export type DeploymentStatus =
  | "queued"
  | "building"
  | "live"
  | "failed"
  | "warning";

export type DeploymentSourceType = "git" | "zip";

export type DeploymentLogLevel = "success" | "warn" | "error" | "info";
