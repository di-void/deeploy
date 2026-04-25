import { createObjectStorageService } from "@deeploy/storage";

import { env } from "../env.js";

export function createStorageService() {
  return createObjectStorageService({
    accessKey: env.MINIO_ACCESS_KEY,
    artifactBucket: env.MINIO_ARTIFACT_BUCKET,
    endpoint: env.MINIO_ENDPOINT,
    logsBucket: env.MINIO_LOGS_BUCKET,
    port: env.MINIO_PORT,
    secretKey: env.MINIO_SECRET_KEY,
    uploadBucket: env.MINIO_BUCKET,
    useSsl: env.MINIO_USE_SSL,
  });
}

export const storageService = createStorageService();
