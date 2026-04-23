import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";

import type { AppRouter } from "@deeploy/api";

function getTrpcUrl() {
  return import.meta.env.VITE_API_URL ?? "http://localhost:4000/trpc";
}

export const trpcClient = createTRPCProxyClient<AppRouter>({
  links: [
    httpBatchLink({
      url: getTrpcUrl(),
    }),
  ],
});
