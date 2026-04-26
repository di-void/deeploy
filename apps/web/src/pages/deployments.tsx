import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import {
  PageContent,
  PageHeader,
  PageShell,
  PageSidebar,
} from "../components/page-shell";
import { SidebarSection } from "../components/sidebar";
import {
  deploymentStatusLabel,
  deploymentStatusTextClass,
  getDeploymentCounts,
} from "../lib/deployments";
import { trpcClient } from "../trpc";

function DeploymentStatCard({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 border border-border bg-white/2 p-3.5">
      <span className="font-display text-[24px] text-ink">{value}</span>
      <span className="leading-[1.7] text-ink-mid">{label}</span>
    </div>
  );
}

export function DeploymentsPage() {
  const {
    data: deploymentRecords = [],
    error,
    isLoading,
  } = useQuery({
    queryKey: ["deployments"],
    queryFn: () => trpcClient.deployments.list.query(),
  });

  const counts = getDeploymentCounts(deploymentRecords);

  return (
    <PageShell>
      <PageSidebar>
        <SidebarSection label="History">
          <div className="grid grid-cols-2 gap-2.5">
            <DeploymentStatCard value={counts.total} label="Total runs" />
            <DeploymentStatCard value={counts.live} label="Live" />
            <DeploymentStatCard value={counts.failed} label="Failed" />
            <DeploymentStatCard value={counts.active} label="Active" />
          </div>
        </SidebarSection>
      </PageSidebar>

      <PageContent>
        <PageHeader
          title="Previous Deployments"
          meta={`${deploymentRecords.length} records`}
          aside="Newest first"
        />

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
                        {deployment.project} / {deployment.branch}
                      </div>
                    </div>
                    <span
                      className={`border border-current px-2.5 py-1 text-[11px] uppercase tracking-[0.08em] ${deploymentStatusTextClass[deployment.status]}`}
                    >
                      {deploymentStatusLabel[deployment.status]}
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
      </PageContent>
    </PageShell>
  );
}
