export const BUILD_QUEUE_NAME = "build-jobs";

export type BuildSourceType = "zip" | "git";

export type BuildCommandOverrides = {
  buildCommand?: string;
  startCommand?: string;
};

export type UploadedObjectRef = {
  bucket: string;
  key: string;
};

export type ZipBuildMetadata = {
  filename: string;
  contentType: string;
  sizeBytes: number;
};

export type ZipBuildJobPayload = {
  deploymentId: string;
  sourceType: "zip";
  uploadedObject: UploadedObjectRef;
  metadata: ZipBuildMetadata;
} & BuildCommandOverrides;

export type GitBuildJobPayload = {
  deploymentId: string;
  sourceType: "git";
  repositoryUrl: string;
  branch?: string;
  commitSha?: string;
} & BuildCommandOverrides;

export type BuildJobPayload = ZipBuildJobPayload | GitBuildJobPayload;

function getSafeArtifactName(value: string) {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

export function buildArtifactObjectKey(
  deploymentId: string,
  filename = "image.oci.tar",
) {
  const safeDeploymentId = getSafeArtifactName(deploymentId) || "deployment";
  const safeFilename = getSafeArtifactName(filename) || "image.oci.tar";

  return `artifacts/${safeDeploymentId}/${safeFilename}`;
}

export function buildImageTag(projectName: string, deploymentId: string) {
  const safeProjectName = getSafeArtifactName(projectName) || "application";
  const safeDeploymentId = getSafeArtifactName(deploymentId) || "deployment";

  return `${safeProjectName}:${safeDeploymentId}`;
}
