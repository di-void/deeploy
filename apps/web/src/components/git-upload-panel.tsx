import { TextField } from "./field";

export function GitUploadPanel({
  projectUrl,
  error,
  disabled,
  onProjectUrlChange,
}: {
  projectUrl: string;
  error: string | null;
  disabled: boolean;
  onProjectUrlChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="mb-3 text-[10px] uppercase tracking-[0.12em] text-ink-light">
        Source URL
      </div>
      <TextField
        label="GitHub Repository URL"
        type="text"
        placeholder="https://github.com/user/repo"
        value={projectUrl}
        onChange={(event) => onProjectUrlChange(event.target.value)}
        disabled={disabled}
      />
      <div className="mt-3 text-[11px] leading-[1.7] text-ink-light">
        Paste a GitHub repository URL and Deeploy will queue it straight into a
        deployment.
      </div>
      {error ? (
        <div className="mt-4 border border-error bg-surface px-3 py-2 text-[11px] text-error">
          {error}
        </div>
      ) : null}
    </div>
  );
}
