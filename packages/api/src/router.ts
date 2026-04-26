import { z } from "zod";
import { isValidGithubRepoUrl } from "@deeploy/build";

import { publicProcedure, router } from "./trpc.js";

const MAX_ZIP_UPLOAD_SIZE_BYTES = 500 * 1024 * 1024;

function isZipFilename(filename: string) {
  return filename.trim().toLowerCase().endsWith(".zip");
}

const zipFilenameSchema = z.string().trim().min(1).refine(isZipFilename, {
  message: "Only .zip uploads are supported",
});

const githubRepoUrlSchema = z
  .string()
  .trim()
  .refine(isValidGithubRepoUrl, {
    message: "Enter a valid public GitHub repository URL",
  });

export const submissionInputSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("zip"),
    filename: zipFilenameSchema,
  }),
  z.object({
    source: z.literal("git"),
    url: githubRepoUrlSchema,
  }),
]);

const requestZipUploadInputSchema = z.object({
  filename: zipFilenameSchema,
  contentType: z.string().trim().min(1),
  sizeBytes: z.number().int().positive().max(MAX_ZIP_UPLOAD_SIZE_BYTES),
});

const createZipDeploymentInputSchema = z.object({
  originalFilename: zipFilenameSchema,
  objectKey: z.string().trim().min(1),
  contentType: z.string().trim().min(1),
  sizeBytes: z.number().int().positive().max(MAX_ZIP_UPLOAD_SIZE_BYTES),
  projectName: z.string().trim().min(1).optional(),
  region: z.string().trim().min(1).optional(),
  buildCommand: z.string().trim().min(1).optional(),
  startCommand: z.string().trim().min(1).optional(),
});

const createGitDeploymentInputSchema = z.object({
  url: githubRepoUrlSchema,
  projectName: z.string().trim().min(1).optional(),
  region: z.string().trim().min(1).optional(),
});

const deleteUploadedObjectInputSchema = z.object({
  objectKey: z.string().trim().min(1),
});

const healthRouter = router({
  check: publicProcedure.query(() => ({
    status: "OK!",
    service: "deeploy-server",
  })),
});

const deploymentsRouter = router({
  list: publicProcedure.query(async ({ ctx }) => ctx.services.deployments.list()),
  byId: publicProcedure
    .input(z.object({ deploymentId: z.string().min(1) }))
    .query(async ({ ctx, input }) =>
      ctx.services.deployments.byId(input.deploymentId),
    ),
  requestZipUpload: publicProcedure
    .input(requestZipUploadInputSchema)
    .mutation(async ({ ctx, input }) =>
      ctx.services.storage.createPresignedDeploymentUpload({
        filename: input.filename,
        contentType: input.contentType,
      }),
    ),
  deleteUploadedObject: publicProcedure
    .input(deleteUploadedObjectInputSchema)
    .mutation(async ({ ctx, input }) => ctx.services.storage.deleteObject(input.objectKey)),
  createZip: publicProcedure
    .input(createZipDeploymentInputSchema)
    .mutation(async ({ ctx, input }) => ctx.services.deployments.createZip(input)),
  createGit: publicProcedure
    .input(createGitDeploymentInputSchema)
    .mutation(async ({ ctx, input }) => ctx.services.deployments.createGit(input)),
  logStream: publicProcedure
    .input(z.object({ deploymentId: z.string().min(1) }))
    .subscription(async function* ({ ctx, input }) {
      for await (const event of ctx.services.deploymentLogs.streamLogs(input.deploymentId)) {
        yield event;
      }
    }),
});

export const appRouter = router({
  health: healthRouter,
  deployments: deploymentsRouter,
});

export type AppRouter = typeof appRouter;
