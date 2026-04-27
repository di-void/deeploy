export const BUILD_QUEUE_NAME = "build-jobs";
export const DEPLOY_QUEUE_NAME = "deploy-jobs";

export type DeployJobPayload = {
  deploymentId: string;
  artifactBucket: string;
  artifactObjectKey: string;
  imageTag: string;
};

export {
  formatDeploymentLogTime,
  mapDeploymentLogLevel,
  normalizeArchivedDeploymentLogRecord,
  toDeploymentLogItem,
} from "./deployment-logs.js";

export type {
  ArchivedDeploymentLogRecord,
  DeploymentLogClass,
  DeploymentLogItemShape,
  LiveDeploymentLogRecord,
} from "./deployment-logs.js";

export type BuildSourceType = "zip" | "git";

export type GithubRepoRef = {
  owner: string;
  repo: string;
  normalizedUrl: string;
};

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

export function parseGithubRepoUrl(url: string): GithubRepoRef | null {
  try {
    const parsed = new URL(url.trim());
    const hostname = parsed.hostname.toLowerCase();

    if (hostname !== "github.com" && hostname !== "www.github.com") {
      return null;
    }

    if (parsed.search || parsed.hash) {
      return null;
    }

    const segments = parsed.pathname.split("/").filter(Boolean);

    if (segments.length !== 2) {
      return null;
    }

    const owner = segments[0] ?? "";
    const repoRaw = segments[1] ?? "";
    const repo = repoRaw.replace(/\.git$/i, "");

    if (owner.length === 0 || repo.length === 0) {
      return null;
    }

    return {
      owner,
      repo,
      normalizedUrl: `https://github.com/${owner}/${repo}`,
    };
  } catch {
    return null;
  }
}

export function isValidGithubRepoUrl(url: string) {
  return parseGithubRepoUrl(url) !== null;
}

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
