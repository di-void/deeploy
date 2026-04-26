import type { ReactNode } from "react";

function joinClasses(...classes: Array<string | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
      {children}
    </div>
  );
}

export function PageSidebar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={joinClasses(
        "sidebar-scroll flex flex-col overflow-y-auto border-r border-border bg-[linear-gradient(180deg,var(--color-surface)_0%,#151310_100%)] max-[980px]:border-r-0 max-[980px]:border-b",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={joinClasses(
        "flex min-h-0 flex-col overflow-hidden bg-bg",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  meta,
  aside,
}: {
  title: ReactNode;
  meta?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 border-b border-border bg-surface px-7 py-3 max-[640px]:px-[18px]">
      <span className="font-display text-[15px] font-semibold">{title}</span>
      {meta ? <span className="text-[11px] text-ink-mid">{meta}</span> : null}
      {aside ? (
        <span className="ml-auto text-[11px] text-ink-light">{aside}</span>
      ) : null}
    </div>
  );
}
