import { useNavigate } from "@tanstack/react-router";
import { type ChangeEvent, useState } from "react";

import { trpcClient } from "../trpc";

const MAX_ZIP_UPLOAD_SIZE_BYTES = 500 * 1024 * 1024;
const INITIAL_ENV_ROWS = [{ id: 1, key: "", value: "" }];

const sourceButtonBaseClass =
  "flex-1 border px-4 py-3 text-center text-[11px] tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const sourceButtonInactiveClass =
  "border-border-dark bg-transparent text-ink-mid hover:border-ink hover:bg-ink hover:text-bg";
const sourceButtonActiveClass = "border-ink bg-ink text-bg";
const sectionEyebrowClass =
  "text-[10px] uppercase tracking-[0.18em] text-ink-light";
const fieldLabelClass =
  "mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-light";
const inputClass =
  "w-full border border-border bg-bg px-3 py-3 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink disabled:cursor-not-allowed disabled:opacity-60";
const envInputClass =
  "w-full border border-border bg-bg px-3 py-2.5 text-[11px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink disabled:cursor-not-allowed disabled:opacity-60";

type SourceMode = "zip" | "git";
type ZipErrorStage = "validation" | "presign" | "upload" | "deployment";

const zipErrorLabels: Record<ZipErrorStage, string> = {
  validation: "Validation failed",
  presign: "Upload setup failed",
  upload: "Upload failed",
  deployment: "Deployment creation failed",
};

function formatSizeLimit(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

function isZipFilename(filename: string) {
  return filename.trim().toLowerCase().endsWith(".zip");
}

function isValidGithubRepoUrl(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();

    if (hostname !== "github.com" && hostname !== "www.github.com") {
      return false;
    }

    if (url.search || url.hash) {
      return false;
    }

    const segments = url.pathname.split("/").filter(Boolean);

    if (segments.length !== 2) {
      return false;
    }

    const owner = segments[0] ?? "";
    const repoRaw = segments[1] ?? "";
    const repo = repoRaw.replace(/\.git$/i, "");

    return owner.length > 0 && repo.length > 0;
  } catch {
    return false;
  }
}

function getSourceButtonClass(isActive: boolean) {
  return `${sourceButtonBaseClass} ${isActive ? sourceButtonActiveClass : sourceButtonInactiveClass}`;
}

export function UploadPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<SourceMode>("zip");
  const [envRows, setEnvRows] = useState(INITIAL_ENV_ROWS);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [projectUrl, setProjectUrl] = useState("");
  const [zipError, setZipError] = useState<{
    stage: ZipErrorStage;
    message: string;
  } | null>(null);
  const [gitError, setGitError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  function addVar() {
    setEnvRows((current) => [
      ...current,
      { id: Date.now() + current.length, key: "", value: "" },
    ]);
  }

  function removeVar(id: number) {
    setEnvRows((current) => current.filter((row) => row.id !== id));
  }

  function updateEnvRow(id: number, field: "key" | "value", value: string) {
    setEnvRows((current) =>
      current.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  async function cleanupUploadedObject(objectKey: string) {
    try {
      await trpcClient.deployments.deleteUploadedObject.mutate({ objectKey });
    } catch {
      // Best-effort cleanup keeps the form flow simple.
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0] ?? null;
    setSelectedFile(nextFile);
    setZipError(null);
  }

  function validateSelectedZip(file: File | null) {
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
            <div className="mb-8 flex gap-2 max-[640px]:flex-col">
              <button
                className={getSourceButtonClass(mode === "zip")}
                type="button"
                onClick={() => setMode("zip")}
                disabled={running}
              >
                ZIP UPLOAD
              </button>
              <button
                className={getSourceButtonClass(mode === "git")}
                type="button"
                onClick={() => setMode("git")}
                disabled={running}
              >
                PROJECT URL
              </button>
            </div>

            {mode === "zip" ? (
              <div>
                <div className="mb-3 text-[10px] uppercase tracking-[0.12em] text-ink-light">
                  Source Upload
                </div>
                <label
                  className="relative block cursor-pointer border-[1.5px] border-dashed border-border-dark px-6 py-14 text-center transition-all hover:border-ink hover:bg-white/3 max-[640px]:px-4 max-[640px]:py-10"
                  id="drop"
                >
                  <input
                    type="file"
                    accept=".zip"
                    onChange={handleFile}
                    disabled={running}
                  />
                  <div className="mb-3 text-[30px] text-ink">⬡</div>
                  <div className="mb-1 text-[14px] text-ink">
                    Upload your project archive
                  </div>
                  <div className="text-[11px] text-ink-light">
                    Drop a `.zip` here or click to browse. Max{" "}
                    {formatSizeLimit(MAX_ZIP_UPLOAD_SIZE_BYTES)}.
                  </div>
                  {selectedFile ? (
                    <div className="mt-4 inline-flex border border-success px-3 py-1.5 text-[11px] text-success">
                      {selectedFile.name}
                    </div>
                  ) : null}
                </label>

                {zipError ? (
                  <div className="mt-4 border border-error bg-surface px-3 py-2 text-[11px] text-error">
                    {zipErrorLabels[zipError.stage]}: {zipError.message}
                  </div>
                ) : null}
              </div>
            ) : (
              <div>
                <div className="mb-3 text-[10px] uppercase tracking-[0.12em] text-ink-light">
                  Source URL
                </div>
                <label className="block">
                  <div className={fieldLabelClass}>GitHub Repository URL</div>
                  <input
                    className={inputClass}
                    type="text"
                    placeholder="https://github.com/user/repo"
                    value={projectUrl}
                    onChange={(event) => setProjectUrl(event.target.value)}
                    disabled={running}
                  />
                </label>
                <div className="mt-3 text-[11px] leading-[1.7] text-ink-light">
                  Paste a GitHub repository URL and Deeploy will queue it
                  straight into a deployment.
                </div>
                {gitError ? (
                  <div className="mt-4 border border-error bg-surface px-3 py-2 text-[11px] text-error">
                    {gitError}
                  </div>
                ) : null}
              </div>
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
              <div className="text-[11px] leading-[1.7] text-ink-light">
                {running
                  ? "Upload controls are locked while Deeploy creates the deployment."
                  : "Env vars stay local in the UI for now and are not submitted yet."}
              </div>
            </div>
          </section>

          <aside className="border border-border bg-surface p-7 max-[640px]:p-5">
            <div className={sectionEyebrowClass}>Environment Variables</div>
            <div className="mt-3 max-w-[28ch] text-[13px] leading-[1.8] text-ink-mid">
              Prepare the runtime values you want attached to this deployment
              once backend support is wired in.
            </div>

            <div className="mt-6 space-y-2.5">
              {envRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] gap-2 max-[640px]:grid-cols-1"
                >
                  <input
                    className={envInputClass}
                    type="text"
                    placeholder="KEY"
                    value={row.key}
                    onChange={(event) =>
                      updateEnvRow(row.id, "key", event.target.value)
                    }
                    disabled={running}
                  />
                  <input
                    className={envInputClass}
                    type="text"
                    placeholder="value"
                    value={row.value}
                    onChange={(event) =>
                      updateEnvRow(row.id, "value", event.target.value)
                    }
                    disabled={running}
                  />
                  <button
                    className="cursor-pointer border border-border bg-transparent text-[16px] leading-none text-ink-light transition-colors hover:border-error hover:text-error disabled:cursor-not-allowed disabled:opacity-40"
                    type="button"
                    onClick={() => removeVar(row.id)}
                    disabled={running}
                    aria-label="Remove environment variable row"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              className="mt-4 w-full cursor-pointer border border-border bg-transparent px-3 py-2.5 text-left text-[11px] tracking-[0.08em] text-ink-mid transition-all hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              onClick={addVar}
              disabled={running}
            >
              + ADD VARIABLE
            </button>

            <div className="mt-6 border border-border bg-bg px-4 py-3 text-[11px] leading-[1.8] text-ink-light">
              UI only for now. These values are not sent with the deployment
              request yet.
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
