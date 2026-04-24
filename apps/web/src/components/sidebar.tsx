import type { ReactNode } from "react";

type SidebarSectionProps = {
  label: string;
  children: ReactNode;
};

export function SidebarSection({ label, children }: SidebarSectionProps) {
  return (
    <div className="border-b border-border px-7 py-6 max-[640px]:px-[18px]">
      <div className="mb-4 text-[10px] uppercase tracking-[0.2em] text-ink-light">
        {label}
      </div>
      {children}
    </div>
  );
}
