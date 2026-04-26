import type { ComponentProps, ReactNode } from "react";

function joinClasses(...classes: Array<string | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-light">
      {children}
    </div>
  );
}

export function ReadOnlyField({
  label,
  value,
  className,
}: {
  label: ReactNode;
  value: string;
  className?: string;
}) {
  return (
    <div className={joinClasses("mb-3.5 last:mb-0", className)}>
      <FieldLabel>{label}</FieldLabel>
      <input
        className="w-full border border-border bg-bg px-2.5 py-2 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink"
        type="text"
        value={value}
        readOnly
      />
    </div>
  );
}

export function TextField({
  label,
  className,
  ...props
}: ComponentProps<"input"> & {
  label: ReactNode;
  className?: string;
}) {
  return (
    <label className="block">
      <FieldLabel>{label}</FieldLabel>
      <input
        className={joinClasses(
          "w-full border border-border bg-bg px-3 py-3 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
        {...props}
      />
    </label>
  );
}
