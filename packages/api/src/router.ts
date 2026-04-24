import { z } from "zod";

import { publicProcedure, router } from "./trpc.js";

export const submissionInputSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("zip"),
    filename: z.string().min(1),
  }),
  z.object({
    source: z.literal("git"),
    url: z.string().url(),
  }),
]);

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
});

export const appRouter = router({
  health: healthRouter,
  deployments: deploymentsRouter,
});

export type AppRouter = typeof appRouter;
