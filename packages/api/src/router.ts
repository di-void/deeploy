import { z } from "zod";

import { publicProcedure, router } from "./trpc.js";

const MAX_ZIP_UPLOAD_SIZE_BYTES = 500 * 1024 * 1024;

function isZipFilename(filename: string) {
  return filename.trim().toLowerCase().endsWith(".zip");
}

const zipFilenameSchema = z.string().trim().min(1).refine(isZipFilename, {
  message: "Only .zip uploads are supported",
});

function isValidGithubRepoUrl(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();

    if (hostname !== "github.com" && hostname !== "www.github.com") {
      return false;
    }

    if (url.search || url.hash) {
      return false;
    }

    const segments = url.pathname.split("/").filter(Boolean);

    if (segments.length !== 2) {
      return false;
    }

    const owner = segments[0] ?? "";
    const repoRaw = segments[1] ?? "";
    const repo = repoRaw.replace(/\.git$/i, "");

    return owner.length > 0 && repo.length > 0;
  } catch {
    return false;
  }
}

const githubRepoUrlSchema = z
  .string()
  .trim()
  .refine(isValidGithubRepoUrl, {
    message: "Enter a valid GitHub repository URL",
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
});

export const appRouter = router({
  health: healthRouter,
  deployments: deploymentsRouter,
});

export type AppRouter = typeof appRouter;
