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
    status: "ok" as const,
    service: "deeploy-server",
  })),
});

export const appRouter = router({
  health: healthRouter,
});

export type AppRouter = typeof appRouter;
