import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, getRouteApi } from "@tanstack/react-router";

import { ReadOnlyField } from "../components/field";
import {
  PageContent,
  PageHeader,
  PageShell,
  PageSidebar,
} from "../components/page-shell";
import { SidebarSection } from "../components/sidebar";
import { deploymentStatusLabel } from "../lib/deployments";
import { trpcClient } from "../trpc";
import { useLogStream } from "../hooks/stream";

const deploymentDetailsRouteApi = getRouteApi("/deployments/$deploymentId");

const logMessageClassNames = {
  "": "text-ink",
  success: "text-success",
  warn: "text-warn",
  error: "text-error",
  info: "text-info",
} as const;

export function DeploymentDetailsPage() {
  const { deploymentId } = deploymentDetailsRouteApi.useParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const {
    data: deployment,
    error,
    isLoading,
  } = useQuery({
    queryKey: ["deployment", deploymentId],
    queryFn: () => trpcClient.deployments.byId.query({ deploymentId }),
  });

  const isActive =
    deployment?.status === "building" ||
    deployment?.status === "queued" ||
    deployment?.status === "deploying";

  const {
    logs: streamedLogs,
    buildComplete,
    finalStatus,
  } = useLogStream(deploymentId, isActive);

  const displayStatus =
    buildComplete && finalStatus
      ? finalStatus === "live"
        ? "Live"
        : "Failed"
      : deployment
        ? deploymentStatusLabel[deployment.status]
        : "";

  const logsToRender = deployment
    ? isActive
      ? streamedLogs
      : deployment.logs
    : [];

  useEffect(() => {
    if (isActive && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logsToRender.length, isActive]);

  if (isLoading) {
    return (
      <PageShell>
        <PageContent>
          <div className="flex h-full items-center justify-center px-7 py-6 text-ink-mid">
            Loading deployment details...
          </div>
        </PageContent>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell>
        <PageContent>
          <div className="flex h-full items-center justify-center px-7 py-6 text-error">
            Failed to load deployment details.
          </div>
        </PageContent>
      </PageShell>
    );
  }

  if (!deployment) {
    return (
      <PageShell>
        <PageContent>
          <PageHeader
            title="Deployment Not Found"
            aside={
              <Link
                to="/deployments"
                className="border border-border-dark px-2.5 py-1 tracking-[0.05em] text-ink-mid transition-colors hover:border-ink hover:bg-ink hover:text-bg"
              >
                Back to deployments
              </Link>
            }
          />

          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-ink-light">
            <div className="mb-1 font-display text-[20px] text-ink">
              Unknown deployment
            </div>
            <div>No build logs are available for `{deploymentId}`.</div>
          </div>
        </PageContent>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageSidebar>
        <SidebarSection label="Deployment">
          <ReadOnlyField label="Deployment ID" value={deployment.id} />
          <ReadOnlyField label="Status" value={displayStatus} />
          <ReadOnlyField label="Branch" value={deployment.branch} />
          <ReadOnlyField label="Duration" value={deployment.duration} />
          {deployment.status === "live" && deployment.url && deployment.url !== "-" && (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] tracking-[0.08em] text-ink-light">URL</span>
              <a
                href={deployment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-[12px] text-info underline underline-offset-2 hover:opacity-75"
              >
                {deployment.url}
              </a>
            </div>
          )}
        </SidebarSection>

        <div className="mt-auto px-7 py-6 max-[640px]:px-[18px]">
          <Link
            to="/deployments"
            className="inline-block w-full bg-ink px-[13px] py-[13px] text-center text-[12px] tracking-[0.1em] text-bg transition-opacity hover:opacity-[0.85]"
          >
            {"ALL DEPLOYMENTS ->"}
          </Link>
        </div>
      </PageSidebar>

      <PageContent>
        <PageHeader
          title="Build Logs"
          meta={deployment.id}
          aside={displayStatus}
        />

        <div
          ref={scrollRef}
          className="log-scrollbar flex flex-1 flex-col gap-0.5 overflow-x-hidden overflow-y-auto px-7 py-6 max-[640px]:px-[18px]"
        >
          {logsToRender.map((log, index) => (
            <div
              key={`${deployment.id}-${log.time}-${log.step}-${index}`}
              className="grid grid-cols-[148px_90px_minmax(0,1fr)] gap-4 text-[12px] leading-[1.8] max-[640px]:grid-cols-1 max-[640px]:gap-1"
            >
              <span className="text-ink-light">{log.time}</span>
              <span className="text-ink-mid">{log.step}</span>
              <span
                className={`${logMessageClassNames[log.cls]} whitespace-pre-wrap break-words`}
              >
                {log.msg}
              </span>
            </div>
          ))}

          {isActive && (
            <div className="flex items-center gap-2 py-1 text-[11px] text-ink-light">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-info" />
              <span>
                {deployment?.status === "deploying"
                  ? "deploying container..."
                  : logsToRender.length > 0
                    ? `${logsToRender[logsToRender.length - 1]?.step ?? "building"}...`
                    : "waiting for build worker..."}
              </span>
            </div>
          )}
        </div>
      </PageContent>
    </PageShell>
  );
}
