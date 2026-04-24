import { randomUUID } from "node:crypto";

import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "../env.js";

const DEPLOYMENT_OBJECT_PREFIX = "deployments";
const DEFAULT_UPLOAD_EXPIRATION_SECONDS = 15 * 60;
const DEFAULT_FILENAME = "upload.zip";
const MINIO_REGION = "us-east-1";

export type StorageObjectMetadata = {
  originalFilename: string;
  uploadedAt: string;
};

export type CreatePresignedDeploymentUploadInput = {
  filename: string;
  contentType: string;
  expiresInSeconds?: number;
};

export type PresignedDeploymentUpload = {
  uploadUrl: string;
  objectKey: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
  metadata: StorageObjectMetadata;
};

function buildStorageEndpoint() {
  const protocol = env.MINIO_USE_SSL ? "https" : "http";

  return `${protocol}://${env.MINIO_ENDPOINT}:${env.MINIO_PORT}`;
}

function getSafeFilename(filename: string) {
  const baseName = filename.split(/[\\/]/).pop()?.trim() ?? "";
  const sanitized = baseName
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return sanitized || DEFAULT_FILENAME;
}

export function buildDeploymentObjectKey(filename: string, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");

  return `${DEPLOYMENT_OBJECT_PREFIX}/${year}/${month}/${day}/${randomUUID()}-${getSafeFilename(filename)}`;
}

export function buildInternalObjectMetadata(
  filename: string,
  uploadedAt = new Date().toISOString(),
): StorageObjectMetadata {
  return {
    originalFilename: filename,
    uploadedAt,
  };
}

function buildSignedMetadataHeaders(metadata: StorageObjectMetadata) {
  return {
    "x-amz-meta-originalfilename": metadata.originalFilename,
    "x-amz-meta-uploadedat": metadata.uploadedAt,
  } satisfies Record<string, string>;
}

export function createStorageService() {
  const client = new S3Client({
    region: MINIO_REGION,
    endpoint: buildStorageEndpoint(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.MINIO_ACCESS_KEY,
      secretAccessKey: env.MINIO_SECRET_KEY,
    },
  });

  return {
    bucket: env.MINIO_BUCKET,
    buildDeploymentObjectKey,
    buildInternalObjectMetadata,
    async createPresignedDeploymentUpload({
      filename,
      contentType,
      expiresInSeconds = DEFAULT_UPLOAD_EXPIRATION_SECONDS,
    }: CreatePresignedDeploymentUploadInput): Promise<PresignedDeploymentUpload> {
      const objectKey = buildDeploymentObjectKey(filename);
      const metadata = buildInternalObjectMetadata(filename);
      const command = new PutObjectCommand({
        Bucket: env.MINIO_BUCKET,
        Key: objectKey,
        ContentType: contentType,
        Metadata: {
          originalfilename: metadata.originalFilename,
          uploadedat: metadata.uploadedAt,
        },
      });
      const uploadUrl = await getSignedUrl(client, command, {
        expiresIn: expiresInSeconds,
      });

      return {
        uploadUrl,
        objectKey,
        expiresInSeconds,
        metadata,
        headers: {
          "content-type": contentType,
          ...buildSignedMetadataHeaders(metadata),
        },
      };
    },
    async deleteObject(objectKey: string) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: env.MINIO_BUCKET,
          Key: objectKey,
        }),
      );
    },
  };
}

export const storageService = createStorageService();
