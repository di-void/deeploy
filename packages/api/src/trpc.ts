import { initTRPC } from "@trpc/server";
import type { DeploymentLogLevel, DeploymentRow } from "@deeploy/db/types";

export type DeploymentListItem = {
  id: string;
  project: string;
  source: string;
  branch: string;
  status: DeploymentRow["status"];
  duration: string;
  region: string;
  startedAt: string;
  url: string;
  commit: string;
  summary: string;
};

export type DeploymentLogItem = {
  time: string;
  step: string;
  msg: string;
  cls: "" | DeploymentLogLevel;
};

export type DeploymentDetails = DeploymentListItem & {
  logs: DeploymentLogItem[];
};

export type TRPCContext = {
  services: {
    deployments: {
      list: () => Promise<DeploymentListItem[]>;
      byId: (deploymentId: string) => Promise<DeploymentDetails | null>;
    };
  };
};

export async function createTRPCContext(context: TRPCContext) {
  return context;
}

const t = initTRPC.context<Awaited<ReturnType<typeof createTRPCContext>>>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
