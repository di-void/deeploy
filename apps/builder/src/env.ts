import { tmpdir } from "node:os";
import { join } from "node:path";

import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    BUILDKIT_HOST: z
      .string()
      .min(1)
      .default("unix:///run/buildkit/buildkitd.sock"),
    DATABASE_URL: z.string().url(),
    HOST: z.string().min(1).default("0.0.0.0"),
    MINIO_ACCESS_KEY: z.string().min(1),
    MINIO_ARTIFACT_BUCKET: z.string().min(1),
    MINIO_BUCKET: z.string().min(1),
    MINIO_ENDPOINT: z.string().min(1),
    MINIO_LOGS_BUCKET: z.string().min(1).default("deeploy-logs"),
    MINIO_PORT: z.coerce.number().int().positive().default(9000),
    MINIO_SECRET_KEY: z.string().min(1),
    MINIO_USE_SSL: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    PORT: z.coerce.number().int().positive().default(4100),
    RAILPACK_PREPARE_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(200_000),
    REDIS_DB: z.coerce.number().int().min(0).default(0),
    REDIS_HOST: z.string().min(1).default("localhost"),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    TEMP_WORKDIR: z.string().min(1).default(join(tmpdir(), "deeploy-builder")),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
