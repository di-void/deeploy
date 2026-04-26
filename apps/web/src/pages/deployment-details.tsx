import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, getRouteApi } from "@tanstack/react-router";

import type { DeploymentLogItem } from "@deeploy/api";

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

const deploymentDetailsRouteApi = getRouteApi("/deployments/$deploymentId");

const logMessageClassNames = {
  "": "text-ink",
  success: "text-success",
  warn: "text-warn",
  error: "text-error",
  info: "text-info",
} as const;

function useLogStream(deploymentId: string, isActive: boolean) {
  const [logs, setLogs] = useState<DeploymentLogItem[]>([]);
  const [buildComplete, setBuildComplete] = useState(false);
  const [finalStatus, setFinalStatus] = useState<"live" | "failed" | null>(
    null,
  );
  const queryClient = useQueryClient();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isActive) {
      setLogs([]);
      setBuildComplete(false);
      setFinalStatus(null);
    }
  }, [deploymentId, isActive]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const subscription = trpcClient.deployments.logStream.subscribe(
      { deploymentId },
      {
        onData: (event) => {
          if (event.type === "log") {
            setLogs((current) => [...current, event.data]);
            return;
          }

          setBuildComplete(true);
          setFinalStatus(event.status);
          queryClient.invalidateQueries({
            queryKey: ["deployment", deploymentId],
          });
        },
        onError: (error) => {
          console.error("Log stream error:", error);
        },
      },
    );

    unsubscribeRef.current = () => subscription.unsubscribe();

    return () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [deploymentId, isActive, queryClient]);

  return { logs, buildComplete, finalStatus };
}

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
    deployment?.status === "building" || deployment?.status === "queued";

  const { logs: streamedLogs, buildComplete, finalStatus } = useLogStream(
    deploymentId,
    isActive,
  );

  const displayStatus = buildComplete && finalStatus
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
            aside={(
              <Link
                to="/deployments"
                className="border border-border-dark px-2.5 py-1 tracking-[0.05em] text-ink-mid transition-colors hover:border-ink hover:bg-ink hover:text-bg"
              >
                Back to deployments
              </Link>
            )}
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
        <PageHeader title="Build Logs" meta={deployment.id} aside={displayStatus} />

        <div ref={scrollRef} className="log-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto px-7 py-6 max-[640px]:px-[18px]">
          {logsToRender.map((log, index) => (
            <div
              key={`${deployment.id}-${log.time}-${log.step}-${index}`}
              className="grid grid-cols-[148px_90px_minmax(0,1fr)] gap-4 text-[12px] leading-[1.8] max-[640px]:grid-cols-1 max-[640px]:gap-1"
            >
              <span className="text-ink-light">{log.time}</span>
              <span className="text-ink-mid">{log.step}</span>
              <span className={logMessageClassNames[log.cls]}>{log.msg}</span>
            </div>
          ))}

          {isActive && (
            <div className="flex items-center gap-2 py-1 text-[11px] text-ink-light">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-info" />
              <span>
                {logsToRender.length > 0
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
