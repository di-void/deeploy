import {
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type {
  DeploymentLogLevel,
  DeploymentSourceType,
  DeploymentStatus,
} from "./domain.js";

export const deployments = pgTable(
  "deployments",
  {
    id: uuid("id").primaryKey(),
    displayId: text("display_id").notNull(),
    projectName: text("project_name").notNull(),
    status: text("status").$type<DeploymentStatus>().notNull(),
    sourceType: text("source_type").$type<DeploymentSourceType>().notNull(),
    gitRepoUrl: text("git_repo_url"),
    gitBranch: text("git_branch"),
    gitCommitSha: text("git_commit_sha"),
    uploadedFilename: text("uploaded_filename"),
    uploadedObjectKey: text("uploaded_object_key"),
    uploadedBucket: text("uploaded_bucket"),
    uploadedContentType: text("uploaded_content_type"),
    uploadedSizeBytes: integer("uploaded_size_bytes"),
    uploadedEtag: text("uploaded_etag"),
    artifactBucket: text("artifact_bucket"),
    artifactObjectKey: text("artifact_object_key"),
    artifactContentType: text("artifact_content_type"),
    artifactSizeBytes: integer("artifact_size_bytes"),
    imageTag: text("image_tag"),
    imageDigest: text("image_digest"),
    region: text("region"),
    buildCommand: text("build_command"),
    startCommand: text("start_command"),
    deployUrl: text("deploy_url"),
    summary: text("summary"),
    logFileBucket: text("log_file_bucket"),
    logFileObjectKey: text("log_file_object_key"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("deployments_display_id_idx").on(table.displayId)],
);

export const deploymentLogs = pgTable("deployment_logs", {
  id: uuid("id").primaryKey(),
  deploymentId: uuid("deployment_id")
    .notNull()
    .references(() => deployments.id, { onDelete: "cascade" }),
  sequence: integer("sequence").notNull(),
  step: text("step").notNull(),
  level: text("level").$type<DeploymentLogLevel>().notNull().default("info"),
  message: text("message").notNull(),
  emittedAt: timestamp("emitted_at", { withTimezone: true }).notNull().defaultNow(),
});
