import type { deploymentLogs, deployments } from "./schema.js";

export type {
  DeploymentLogLevel,
  DeploymentSourceType,
  DeploymentStatus,
} from "./domain.js";

export type DeploymentRow = typeof deployments.$inferSelect;
export type NewDeploymentRow = typeof deployments.$inferInsert;

export type DeploymentLogRow = typeof deploymentLogs.$inferSelect;
export type NewDeploymentLogRow = typeof deploymentLogs.$inferInsert;

export {};
