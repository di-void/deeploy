import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    CORS_ORIGIN: z.string().min(1).default("http://localhost:3000"),
    DATABASE_URL: z.string().url(),
    HOST: z.string().min(1).default("0.0.0.0"),
    MINIO_ACCESS_KEY: z.string().min(1),
    MINIO_ARTIFACT_BUCKET: z.string().min(1),
    MINIO_BUCKET: z.string().min(1),
    MINIO_ENDPOINT: z.string().min(1),
    MINIO_LOGS_BUCKET: z.string().min(1).default("deeploy-logs"),
    MINIO_PORT: z.coerce.number().int().positive().default(9000),
    MINIO_PUBLIC_ENDPOINT: z.string().min(1).optional(),
    MINIO_PUBLIC_PORT: z.coerce.number().int().positive().optional(),
    MINIO_SECRET_KEY: z.string().min(1),
    MINIO_PUBLIC_USE_SSL: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === "true")),
    MINIO_USE_SSL: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    PORT: z.coerce.number().int().positive().default(4000),
    REDIS_DB: z.coerce.number().int().min(0).default(0),
    REDIS_HOST: z.string().min(1).default("localhost"),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
