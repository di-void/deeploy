import { Link } from "@tanstack/react-router";

const navLinkClass =
  "flex items-center gap-1.5 border-b-2 border-transparent px-1 pb-[2px] pt-[4px] text-[13px] font-medium tracking-wide text-ink-mid transition-colors hover:text-ink";
const activeNavLinkClass =
  "flex items-center gap-1.5 border-b-2 border-ink px-1 pb-[2px] pt-[4px] text-[13px] font-medium tracking-wide text-ink transition-colors";

export function AppHeader() {
  return (
    <header className="flex h-14 items-stretch border-b border-border bg-surface px-8 max-[980px]:h-auto max-[980px]:flex-wrap max-[980px]:gap-3 max-[980px]:px-5 max-[980px]:py-4 max-[640px]:px-4 max-[640px]:py-3.5">
      <div className="mr-8 flex items-center gap-3 max-[980px]:mr-0">
        <div className="brand-mark h-6 w-6 shrink-0 bg-ink" />
        <Link to="/">
          <span className="font-display text-[18px] font-semibold tracking-[-0.01em]">
            Deeploy
          </span>
        </Link>
      </div>

      <nav
        className="flex items-stretch gap-6 max-[980px]:w-full max-[640px]:gap-4"
        aria-label="Main navigation"
      >
        <Link
          to="/deployments"
          className={navLinkClass}
          activeProps={{ className: activeNavLinkClass }}
        >
          Deployments
        </Link>
        <Link
          to="/upload"
          className={navLinkClass}
          activeProps={{ className: activeNavLinkClass }}
        >
          New Deploy
        </Link>
      </nav>
    </header>
  );
}
