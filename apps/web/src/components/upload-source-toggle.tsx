function getButtonClass(isActive: boolean) {
  const baseClass =
    "flex-1 border px-4 py-3 text-center text-[11px] tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:opacity-50";

  return isActive
    ? `${baseClass} border-ink bg-ink text-bg`
    : `${baseClass} border-border-dark bg-transparent text-ink-mid hover:border-ink hover:bg-ink hover:text-bg`;
}

export function UploadSourceToggle({
  mode,
  disabled,
  onChange,
}: {
  mode: "zip" | "git";
  disabled: boolean;
  onChange: (mode: "zip" | "git") => void;
}) {
  return (
    <div className="mb-8 flex gap-2 max-[640px]:flex-col">
      <button
        className={getButtonClass(mode === "zip")}
        type="button"
        onClick={() => onChange("zip")}
        disabled={disabled}
      >
        ZIP UPLOAD
      </button>
      <button
        className={getButtonClass(mode === "git")}
        type="button"
        onClick={() => onChange("git")}
        disabled={disabled}
      >
        PROJECT URL
      </button>
    </div>
  );
}
