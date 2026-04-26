import type { ChangeEvent } from "react";

import {
  formatSizeLimit,
  MAX_ZIP_UPLOAD_SIZE_BYTES,
  zipErrorLabels,
} from "../lib/upload";

export function ZipUploadPanel({
  selectedFile,
  error,
  disabled,
  onFileChange,
}: {
  selectedFile: File | null;
  error: { stage: keyof typeof zipErrorLabels; message: string } | null;
  disabled: boolean;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div>
      <div className="mb-3 text-[10px] uppercase tracking-[0.12em] text-ink-light">
        Source Upload
      </div>
      <label className="relative block cursor-pointer border-[1.5px] border-dashed border-border-dark px-6 py-14 text-center transition-all hover:border-ink hover:bg-white/3 max-[640px]:px-4 max-[640px]:py-10">
        <input
          className="absolute inset-0 cursor-pointer opacity-0"
          type="file"
          accept=".zip"
          onChange={onFileChange}
          disabled={disabled}
        />
        <div className="mb-3 text-[24px] text-ink">[]</div>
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

      {error ? (
        <div className="mt-4 border border-error bg-surface px-3 py-2 text-[11px] text-error">
          {zipErrorLabels[error.stage]}: {error.message}
        </div>
      ) : null}
    </div>
  );
}
