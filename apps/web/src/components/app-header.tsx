import { Link } from "@tanstack/react-router";

export function AppHeader() {
  return (
    <header className="flex h-14 items-stretch border-b-2 border-ink bg-surface px-8 max-[980px]:h-auto max-[980px]:flex-wrap max-[980px]:gap-3 max-[980px]:px-5 max-[980px]:py-4 max-[640px]:px-4 max-[640px]:py-3.5">
      <div className="mr-6 flex items-center gap-3 border-r border-border pr-6 max-[980px]:mr-0">
        <div className="brand-mark h-7 w-7 shrink-0 bg-ink" />
        <Link to="/">
          <span className="font-display text-[18px] font-semibold tracking-[-0.01em]">
            Deeploy
          </span>
        </Link>
      </div>

      <div
        className="flex items-center gap-2 text-[12px] text-ink-mid max-[640px]:w-full max-[640px]:overflow-x-auto"
        aria-label="Breadcrumb"
      >
        <span>Projects</span>
        <span className="text-ink-light">/</span>
        <span>my-application</span>
      </div>

      <div className="ml-auto flex items-center gap-3 max-[980px]:ml-0 max-[980px]:w-full max-[980px]:justify-start">
        <Link
          to="/deployments"
          className="border border-border-dark px-2.5 py-1 text-[11px] tracking-[0.05em] text-ink-mid transition-colors hover:border-ink hover:bg-ink hover:text-bg"
          activeProps={{
            className:
              "border border-ink bg-ink px-2.5 py-1 text-[11px] tracking-[0.05em] text-bg transition-colors",
          }}
        >
          Deployments
        </Link>
        <Link
          to="/upload"
          className="border border-border-dark px-2.5 py-1 text-[11px] tracking-[0.05em] text-ink-mid transition-colors hover:border-ink hover:bg-ink hover:text-bg"
          activeProps={{
            className:
              "border border-ink bg-ink px-2.5 py-1 text-[11px] tracking-[0.05em] text-bg transition-colors",
          }}
        >
          Upload
        </Link>
      </div>
    </header>
  );
}
