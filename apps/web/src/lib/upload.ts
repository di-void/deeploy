import { isValidGithubRepoUrl as isValidGithubRepoUrlValue } from "@deeploy/build";

export const MAX_ZIP_UPLOAD_SIZE_BYTES = 500 * 1024 * 1024;

export const zipErrorLabels = {
  validation: "Validation failed",
  presign: "Upload setup failed",
  upload: "Upload failed",
  deployment: "Deployment creation failed",
} as const;

export function formatSizeLimit(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

export function isZipFilename(filename: string) {
  return filename.trim().toLowerCase().endsWith(".zip");
}

export function isValidGithubRepoUrl(value: string) {
  return isValidGithubRepoUrlValue(value);
}

export function validateSelectedZip(file: File | null) {
  if (!file) {
    return "Select a ZIP file to upload.";
  }

  if (!isZipFilename(file.name)) {
    return "Only .zip uploads are supported.";
  }

  if (file.size > MAX_ZIP_UPLOAD_SIZE_BYTES) {
    return `ZIP uploads must be ${formatSizeLimit(MAX_ZIP_UPLOAD_SIZE_BYTES)} or smaller.`;
  }

  return null;
}
