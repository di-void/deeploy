import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";

import type { AppRouter } from "@deeploy/api";
import { env } from "./env";

export const trpcClient = createTRPCProxyClient<AppRouter>({
  links: [
    httpBatchLink({
      url: env.VITE_API_URL,
    }),
  ],
});
