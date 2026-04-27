import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const DEPLOYMENT_OBJECT_PREFIX = "deployments";
const DEFAULT_UPLOAD_EXPIRATION_SECONDS = 15 * 60;
const DEFAULT_FILENAME = "upload.zip";
const MINIO_REGION = "us-east-1";

export type ObjectStorageConfig = {
  accessKey: string;
  artifactBucket: string;
  endpoint: string;
  logsBucket: string;
  port: number;
  publicEndpoint?: string;
  publicPort?: number;
  publicUseSsl?: boolean;
  secretKey: string;
  uploadBucket: string;
  useSsl: boolean;
};

export type CreatePresignedDeploymentUploadInput = {
  filename: string;
  expiresInSeconds?: number;
};

export type PresignedDeploymentUpload = {
  uploadUrl: string;
  objectKey: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
};

export type DownloadedObject = {
  body: Buffer;
  bucket: string;
  contentType: string | null;
  etag: string | null;
  key: string;
  sizeBytes: number | null;
};

export type UploadArtifactInput = {
  body: Buffer | Uint8Array | string;
  contentType: string;
  objectKey: string;
  sizeBytes?: number;
};

export type UploadedArtifact = {
  bucket: string;
  contentType: string;
  etag: string | null;
  key: string;
  sizeBytes: number;
};

function buildStorageEndpoint(config: ObjectStorageConfig) {
  const protocol = config.useSsl ? "https" : "http";

  return `${protocol}://${config.endpoint}:${config.port}`;
}

function buildPublicStorageEndpoint(config: ObjectStorageConfig) {
  const protocol = (config.publicUseSsl ?? config.useSsl) ? "https" : "http";
  const endpoint = config.publicEndpoint ?? config.endpoint;
  const port = config.publicPort ?? config.port;

  return `${protocol}://${endpoint}:${port}`;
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

async function readBodyToBuffer(body: NonNullable<DownloadedObject["body"]> | unknown) {
  if (!body || typeof body !== "object") {
    return Buffer.alloc(0);
  }

  if ("transformToByteArray" in body && typeof body.transformToByteArray === "function") {
    const bytes = await body.transformToByteArray();
    return Buffer.from(bytes);
  }

  if ("transformToString" in body && typeof body.transformToString === "function") {
    const value = await body.transformToString();
    return Buffer.from(value);
  }

  throw new Error("Unsupported object body response.");
}

export function buildDeploymentObjectKey(filename: string, now = new Date()) {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");

  return `${DEPLOYMENT_OBJECT_PREFIX}/${year}/${month}/${day}/${crypto.randomUUID()}-${getSafeFilename(filename)}`;
}

export function createObjectStorageService(config: ObjectStorageConfig) {
  const internalClient = new S3Client({
    region: MINIO_REGION,
    endpoint: buildStorageEndpoint(config),
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
    },
  });
  const publicClient = new S3Client({
    region: MINIO_REGION,
    endpoint: buildPublicStorageEndpoint(config),
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
    },
  });

  return {
    artifactBucket: config.artifactBucket,
    logsBucket: config.logsBucket,
    uploadBucket: config.uploadBucket,
    buildDeploymentObjectKey,
    async createPresignedDeploymentUpload({
      filename,
      expiresInSeconds = DEFAULT_UPLOAD_EXPIRATION_SECONDS,
    }: CreatePresignedDeploymentUploadInput): Promise<PresignedDeploymentUpload> {
      const objectKey = buildDeploymentObjectKey(filename);
      const command = new PutObjectCommand({
        Bucket: config.uploadBucket,
        Key: objectKey,
      });
      const uploadUrl = await getSignedUrl(publicClient, command, {
        expiresIn: expiresInSeconds,
      });

      return {
        uploadUrl,
        objectKey,
        expiresInSeconds,
        headers: {},
      };
    },
    async deleteObject(objectKey: string) {
      await internalClient.send(
        new DeleteObjectCommand({
          Bucket: config.uploadBucket,
          Key: objectKey,
        }),
      );
    },
    async downloadUploadedObject(objectKey: string): Promise<DownloadedObject> {
      const response = await internalClient.send(
        new GetObjectCommand({
          Bucket: config.uploadBucket,
          Key: objectKey,
        }),
      );

      return {
        body: await readBodyToBuffer(response.Body),
        bucket: config.uploadBucket,
        contentType: response.ContentType ?? null,
        etag: response.ETag ?? null,
        key: objectKey,
        sizeBytes: response.ContentLength ?? null,
      };
    },
    async uploadBuildArtifact({
      body,
      contentType,
      objectKey,
      sizeBytes,
    }: UploadArtifactInput): Promise<UploadedArtifact> {
      const resolvedSizeBytes =
        sizeBytes ??
        (typeof body === "string"
          ? Buffer.byteLength(body)
          : body.byteLength);

      const response = await internalClient.send(
        new PutObjectCommand({
          Bucket: config.artifactBucket,
          Key: objectKey,
          Body: body,
          ContentType: contentType,
          ContentLength: resolvedSizeBytes,
        }),
      );

      return {
        bucket: config.artifactBucket,
        contentType,
        etag: response.ETag ?? null,
        key: objectKey,
        sizeBytes: resolvedSizeBytes,
      };
    },
    async uploadLogFile({
      body,
      objectKey,
    }: {
      body: Buffer | Uint8Array | string;
      objectKey: string;
    }) {
      const contentType = "application/x-ndjson";
      const sizeBytes =
        typeof body === "string" ? Buffer.byteLength(body) : body.byteLength;

      await internalClient.send(
        new PutObjectCommand({
          Bucket: config.logsBucket,
          Key: objectKey,
          Body: body,
          ContentType: contentType,
          ContentLength: sizeBytes,
        }),
      );

      return {
        bucket: config.logsBucket,
        key: objectKey,
        contentType,
        sizeBytes,
      };
    },
    async downloadLogFile(objectKey: string): Promise<DownloadedObject> {
      const response = await internalClient.send(
        new GetObjectCommand({
          Bucket: config.logsBucket,
          Key: objectKey,
        }),
      );

      return {
        body: await readBodyToBuffer(response.Body),
        bucket: config.logsBucket,
        contentType: response.ContentType ?? null,
        etag: response.ETag ?? null,
        key: objectKey,
        sizeBytes: response.ContentLength ?? null,
      };
    },
    async downloadBuildArtifact(objectKey: string): Promise<DownloadedObject> {
      const response = await internalClient.send(
        new GetObjectCommand({
          Bucket: config.artifactBucket,
          Key: objectKey,
        }),
      );

      return {
        body: await readBodyToBuffer(response.Body),
        bucket: config.artifactBucket,
        contentType: response.ContentType ?? null,
        etag: response.ETag ?? null,
        key: objectKey,
        sizeBytes: response.ContentLength ?? null,
      };
    },
  };
}
