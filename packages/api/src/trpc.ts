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

export type DeploymentLogEvent =
  | { type: "log"; data: DeploymentLogItem }
  | { type: "complete"; status: "live" | "failed" };

export type CreatePresignedZipUploadInput = {
  filename: string;
  contentType: string;
};

export type PresignedZipUpload = {
  uploadUrl: string;
  objectKey: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
};

export type CreateZipDeploymentInput = {
  originalFilename: string;
  objectKey: string;
  contentType: string;
  sizeBytes: number;
  projectName?: string;
  region?: string;
  buildCommand?: string;
  startCommand?: string;
};

export type CreateGitDeploymentInput = {
  url: string;
  projectName?: string;
  region?: string;
};

export type CreatedDeployment = {
  deploymentId: string;
  status: DeploymentRow["status"];
};

export type DeleteUploadedObjectInput = {
  objectKey: string;
};

export type TRPCContext = {
  services: {
    storage: {
      createPresignedDeploymentUpload: (
        input: CreatePresignedZipUploadInput,
      ) => Promise<PresignedZipUpload>;
      deleteObject: (objectKey: string) => Promise<void>;
    };
    deployments: {
      list: () => Promise<DeploymentListItem[]>;
      byId: (deploymentId: string) => Promise<DeploymentDetails | null>;
      createZip: (input: CreateZipDeploymentInput) => Promise<CreatedDeployment>;
      createGit: (input: CreateGitDeploymentInput) => Promise<CreatedDeployment>;
    };
    deploymentLogs: {
      streamLogs: (deploymentId: string) => AsyncIterable<DeploymentLogEvent>;
    };
  };
};

export async function createTRPCContext(context: TRPCContext) {
  return context;
}

const t = initTRPC.context<Awaited<ReturnType<typeof createTRPCContext>>>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
