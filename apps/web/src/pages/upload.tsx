import { useNavigate } from "@tanstack/react-router";
import { type ChangeEvent, useState } from "react";

import { GitUploadPanel } from "../components/git-upload-panel";
import { UploadSourceToggle } from "../components/upload-source-toggle";
import { ZipUploadPanel } from "../components/zip-upload-panel";
import {
  getErrorMessage,
  isValidGithubRepoUrl,
  validateSelectedZip,
} from "../lib/upload";
import { trpcClient } from "../trpc";

type SourceMode = "zip" | "git";
type ZipErrorStage = "validation" | "presign" | "upload" | "deployment";

export function UploadPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<SourceMode>("zip");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [projectUrl, setProjectUrl] = useState("");
  const [zipError, setZipError] = useState<{
    stage: ZipErrorStage;
    message: string;
  } | null>(null);
  const [gitError, setGitError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function cleanupUploadedObject(objectKey: string) {
    try {
      await trpcClient.deployments.deleteUploadedObject.mutate({ objectKey });
    } catch {
      // Best-effort cleanup keeps form flow simple.
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    setSelectedFile(event.target.files?.[0] ?? null);
    setZipError(null);
  }

  function handleModeChange(nextMode: SourceMode) {
    setMode(nextMode);

    if (nextMode === "git") {
      setZipError(null);
      return;
    }

    setGitError(null);
  }

  function handleProjectUrlChange(value: string) {
    setProjectUrl(value);
    setGitError(null);
  }

  async function runZipDeployment() {
    const validationError = validateSelectedZip(selectedFile);

    if (validationError) {
      setZipError({ stage: "validation", message: validationError });
      return;
    }

    const file = selectedFile;

    if (!file) {
      setZipError({
        stage: "validation",
        message: "Select a ZIP file to upload.",
      });
      return;
    }

    setRunning(true);
    setZipError(null);
    setGitError(null);

    let presignedUpload;

    try {
      presignedUpload = await trpcClient.deployments.requestZipUpload.mutate({
        filename: file.name,
        contentType: file.type || "application/zip",
        sizeBytes: file.size,
      });
    } catch (error) {
      setZipError({
        stage: "presign",
        message: getErrorMessage(error, "Could not create an upload URL."),
      });
      setRunning(false);
      return;
    }

    try {
      const uploadResponse = await fetch(presignedUpload.uploadUrl, {
        method: "PUT",
        headers: presignedUpload.headers,
        body: file,
      });

      if (!uploadResponse.ok) {
        const responseText = await uploadResponse.text();
        throw new Error(
          responseText || `Storage service returned ${uploadResponse.status}`,
        );
      }
    } catch (error) {
      setZipError({
        stage: "upload",
        message: getErrorMessage(error, "The ZIP file could not be uploaded."),
      });
      setRunning(false);
      return;
    }

    try {
      const deployment = await trpcClient.deployments.createZip.mutate({
        originalFilename: file.name,
        objectKey: presignedUpload.objectKey,
        contentType: file.type || "application/zip",
        sizeBytes: file.size,
      });

      await navigate({
        to: "/deployments/$deploymentId",
        params: { deploymentId: deployment.deploymentId },
      });
    } catch (error) {
      await cleanupUploadedObject(presignedUpload.objectKey);
      setZipError({
        stage: "deployment",
        message: getErrorMessage(
          error,
          "The deployment record could not be created.",
        ),
      });
      setRunning(false);
    }
  }

  async function runGitDeployment() {
    const trimmedUrl = projectUrl.trim();

    if (!trimmedUrl) {
      setGitError("Paste a project URL to continue.");
      return;
    }

    if (!isValidGithubRepoUrl(trimmedUrl)) {
      setGitError("Enter a valid GitHub repository URL.");
      return;
    }

    setRunning(true);
    setZipError(null);
    setGitError(null);

    try {
      const deployment = await trpcClient.deployments.createGit.mutate({
        url: trimmedUrl,
      });

      await navigate({
        to: "/deployments/$deploymentId",
        params: { deploymentId: deployment.deploymentId },
      });
    } catch (error) {
      setGitError(
        getErrorMessage(error, "The project URL could not be queued."),
      );
      setRunning(false);
    }
  }

  async function deploy() {
    if (running) {
      return;
    }

    if (mode === "git") {
      await runGitDeployment();
      return;
    }

    await runZipDeployment();
  }

  return (
    <div className="flex flex-1 overflow-y-auto bg-bg">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-8 py-10 max-[980px]:px-5 max-[640px]:px-4 max-[640px]:py-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:items-start">
          <section className="border border-border bg-[linear-gradient(180deg,rgba(25,23,20,1)_0%,rgba(17,16,14,1)_100%)] p-7 max-[640px]:p-5">
            <UploadSourceToggle
              mode={mode}
              disabled={running}
              onChange={handleModeChange}
            />

            {mode === "zip" ? (
              <ZipUploadPanel
                selectedFile={selectedFile}
                error={zipError}
                disabled={running}
                onFileChange={handleFile}
              />
            ) : (
              <GitUploadPanel
                projectUrl={projectUrl}
                error={gitError}
                disabled={running}
                onProjectUrlChange={handleProjectUrlChange}
              />
            )}

            <div className="mt-8 flex items-center gap-4 border-t border-border pt-6 max-[640px]:mt-6 max-[640px]:flex-col max-[640px]:items-stretch">
              <button
                className="inline-flex min-w-[220px] cursor-pointer items-center justify-center border-0 bg-ink px-5 py-3 text-center text-[12px] tracking-[0.1em] text-bg transition-opacity hover:opacity-[0.85] disabled:cursor-not-allowed disabled:opacity-35 max-[640px]:w-full"
                type="button"
                onClick={() => {
                  void deploy();
                }}
                disabled={running}
              >
                {running ? "STARTING DEPLOYMENT..." : "DEPLOY NOW ->"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
