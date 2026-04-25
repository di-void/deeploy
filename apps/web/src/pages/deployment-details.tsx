import { Link, getRouteApi } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { SidebarSection } from "../components/sidebar";
import { trpcClient } from "../trpc";

const statusCopy = {
  queued: "Queued",
  live: "Live",
  failed: "Failed",
  building: "Building",
  warning: "Warning",
} as const;

const deploymentDetailsRouteApi = getRouteApi("/deployments/$deploymentId");
const fieldClass = "mb-3.5 last:mb-0";
const fieldLabelClass =
  "mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-light";
const inputClass =
  "w-full border border-border bg-bg px-2.5 py-2 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink";
const logMessageClassNames = {
  "": "text-ink",
  success: "text-success",
  warn: "text-warn",
  error: "text-error",
  info: "text-info",
} as const;

export function DeploymentDetailsPage() {
  const { deploymentId } = deploymentDetailsRouteApi.useParams();
  const { data: deployment, error, isLoading } = useQuery({
    queryKey: ["deployment", deploymentId],
    queryFn: () => trpcClient.deployments.byId.query({ deploymentId }),
  });

  if (isLoading) {
    return (
      <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
        <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
          <div className="flex h-full items-center justify-center px-7 py-6 text-ink-mid">
            Loading deployment details...
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
        <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
          <div className="flex h-full items-center justify-center px-7 py-6 text-error">
            Failed to load deployment details.
          </div>
        </div>
      </div>
    );
  }

  if (!deployment) {
    return (
      <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
        <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
          <div className="flex items-center gap-4 border-b border-border bg-surface px-7 py-3 max-[640px]:px-[18px]">
            <span className="font-display text-[15px] font-semibold">
              Deployment Not Found
            </span>
            <span className="ml-auto text-[11px] text-ink-light">
              <Link
                to="/deployments"
                className="border border-border-dark px-2.5 py-1 tracking-[0.05em] text-ink-mid transition-colors hover:border-ink hover:bg-ink hover:text-bg"
              >
                Back to deployments
              </Link>
            </span>
          </div>

          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-ink-light">
            <div className="font-display mb-1 text-[20px] text-ink">
              Unknown deployment
            </div>
            <div>No build logs are available for `{deploymentId}`.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
      <div className="sidebar-scroll flex flex-col overflow-y-auto border-r border-border bg-[linear-gradient(180deg,var(--color-surface)_0%,#151310_100%)] max-[980px]:border-r-0 max-[980px]:border-b">
        <SidebarSection label="Deployment">
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Deployment ID</div>
            <input
              className={inputClass}
              type="text"
              value={deployment.id}
              readOnly
            />
          </div>
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Status</div>
            <input
              className={inputClass}
              type="text"
              value={statusCopy[deployment.status]}
              readOnly
            />
          </div>
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Branch</div>
            <input
              className={inputClass}
              type="text"
              value={deployment.branch}
              readOnly
            />
          </div>
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Duration</div>
            <input
              className={inputClass}
              type="text"
              value={deployment.duration}
              readOnly
            />
          </div>
        </SidebarSection>

        <div className="mt-auto px-7 py-6 max-[640px]:px-[18px]">
          <Link
            to="/deployments"
            className="inline-block w-full bg-ink px-[13px] py-[13px] text-center text-[12px] tracking-[0.1em] text-bg transition-opacity hover:opacity-[0.85]"
          >
            ALL DEPLOYMENTS →
          </Link>
        </div>
      </div>

      <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
        <div className="flex items-center gap-4 border-b border-border bg-surface px-7 py-3 max-[640px]:px-[18px]">
          <span className="font-display text-[15px] font-semibold">
            Build Logs
          </span>
          <span className="text-[11px] text-ink-mid">{deployment.id}</span>
          <span className="ml-auto text-[11px] text-ink-light">
            {statusCopy[deployment.status]}
          </span>
        </div>

        <div className="log-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto px-7 py-6 max-[640px]:px-[18px]">
          {deployment.logs.map((log) => (
            <div
              key={`${deployment.id}-${log.time}-${log.step}`}
              className="grid grid-cols-[148px_90px_minmax(0,1fr)] gap-4 text-[12px] leading-[1.8] max-[640px]:grid-cols-1 max-[640px]:gap-1"
            >
              <span className="text-ink-light">{log.time}</span>
              <span className="text-ink-mid">{log.step}</span>
              <span className={logMessageClassNames[log.cls]}>{log.msg}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
