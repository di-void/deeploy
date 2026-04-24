import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  server: {
    CORS_ORIGIN: z.string().min(1).default("http://localhost:3000"),
    DATABASE_URL: z.string().url(),
    HOST: z.string().min(1).default("0.0.0.0"),
    MINIO_ACCESS_KEY: z.string().min(1),
    MINIO_BUCKET: z.string().min(1),
    MINIO_ENDPOINT: z.string().min(1),
    MINIO_PORT: z.coerce.number().int().positive().default(9000),
    MINIO_SECRET_KEY: z.string().min(1),
    MINIO_USE_SSL: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    PORT: z.coerce.number().int().positive().default(4000),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
