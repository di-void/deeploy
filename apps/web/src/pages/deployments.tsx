import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { trpcClient } from "../trpc";
import { SidebarSection } from "../components/sidebar";

const statusCopy = {
  queued: "Queued",
  live: "Live",
  failed: "Failed",
  building: "Building",
  warning: "Warning",
} as const;

const statusClassNames = {
  queued: "text-info",
  live: "text-success",
  failed: "text-error",
  building: "text-info",
  warning: "text-warn",
} as const;

export function DeploymentsPage() {
  const {
    data: deploymentRecords = [],
    error,
    isLoading,
  } = useQuery({
    queryKey: ["deployments"],
    queryFn: () => trpcClient.deployments.list.query(),
  });

  const counts = useMemo(
    () => ({
      total: deploymentRecords.length,
      live: deploymentRecords.filter(
        (deployment) => deployment.status === "live",
      ).length,
      failed: deploymentRecords.filter(
        (deployment) => deployment.status === "failed",
      ).length,
      active: deploymentRecords.filter(
        (deployment) =>
          deployment.status === "queued" || deployment.status === "building",
      ).length,
    }),
    [deploymentRecords],
  );

  return (
    <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
      <div className="sidebar-scroll flex flex-col overflow-y-auto border-r border-border bg-[linear-gradient(180deg,var(--color-surface)_0%,#151310_100%)] max-[980px]:border-r-0 max-[980px]:border-b">
        <SidebarSection label="History">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5 border border-border bg-white/2 p-3.5">
              <span className="font-display text-[24px] text-ink">{counts.total}</span>
              <span className="leading-[1.7] text-ink-mid">Total runs</span>
            </div>
            <div className="flex flex-col gap-1.5 border border-border bg-white/2 p-3.5">
              <span className="font-display text-[24px] text-ink">{counts.live}</span>
              <span className="leading-[1.7] text-ink-mid">Live</span>
            </div>
            <div className="flex flex-col gap-1.5 border border-border bg-white/2 p-3.5">
              <span className="font-display text-[24px] text-ink">{counts.failed}</span>
              <span className="leading-[1.7] text-ink-mid">Failed</span>
            </div>
            <div className="flex flex-col gap-1.5 border border-border bg-white/2 p-3.5">
              <span className="font-display text-[24px] text-ink">{counts.active}</span>
              <span className="leading-[1.7] text-ink-mid">Active</span>
            </div>
          </div>
        </SidebarSection>
      </div>

      <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
        <div className="flex items-center gap-4 border-b border-border bg-surface px-7 py-3 max-[640px]:px-[18px]">
          <span className="font-display text-[15px] font-semibold">
            Previous Deployments
          </span>
          <span className="text-[11px] text-ink-mid">
            {deploymentRecords.length} records
          </span>
          <span className="ml-auto text-[11px] text-ink-light">Newest first</span>
        </div>

        <div className="flex-1 overflow-y-auto px-7 py-6 max-[640px]:px-[18px]">
          {isLoading ? (
            <div className="border border-border bg-surface p-5 text-ink-mid">
              Loading deployments...
            </div>
          ) : error ? (
            <div className="border border-error bg-surface p-5 text-error">
              Failed to load deployments.
            </div>
          ) : (
            <div className="grid gap-4">
              {deploymentRecords.map((deployment) => (
                <Link
                  key={deployment.id}
                  to="/deployments/$deploymentId"
                  params={{ deploymentId: deployment.id }}
                  className="block w-full border border-border bg-surface p-5 text-left text-ink transition-[border-color,transform] duration-150 hover:-translate-y-px hover:border-ink"
                  activeProps={{
                    className:
                      "block w-full -translate-y-px border border-ink bg-surface p-5 text-left text-ink transition-[border-color,transform] duration-150",
                  }}
                >
                  <div className="mb-3 flex items-center justify-between gap-3 max-[640px]:flex-col max-[640px]:items-start">
                    <div>
                      <div className="text-[14px] text-ink">{deployment.id}</div>
                      <div className="mt-1 text-ink-light">
                        {deployment.project} · {deployment.branch}
                      </div>
                    </div>
                    <span
                      className={`border border-current px-2.5 py-1 text-[11px] uppercase tracking-[0.08em] ${statusClassNames[deployment.status]}`}
                    >
                      {statusCopy[deployment.status]}
                    </span>
                  </div>

                  <div className="mb-3.5 flex flex-wrap items-center justify-start gap-3 text-ink-light">
                    <span>{deployment.startedAt}</span>
                    <span>{deployment.duration}</span>
                    <span>{deployment.region}</span>
                    <span>{deployment.source}</span>
                  </div>

                  <div className="mb-4 leading-[1.8] text-ink-mid">
                    {deployment.summary}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-ink-light max-[640px]:flex-col max-[640px]:items-start">
                    <span className="text-ink">{deployment.url}</span>
                    <span>Commit {deployment.commit}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
