import { useState, useEffect, useRef } from "react";
import type { DeploymentLogItem } from "@deeploy/api";
import { useQueryClient } from "@tanstack/react-query";
import { trpcClient } from "../trpc";

export function useLogStream(deploymentId: string, isActive: boolean) {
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
