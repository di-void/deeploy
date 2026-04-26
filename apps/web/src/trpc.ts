import {
  createTRPCClient,
  httpBatchLink,
  splitLink,
  unstable_httpSubscriptionLink,
} from "@trpc/client";

import type { AppRouter } from "@deeploy/api";
import { env } from "./env";

export const trpcClient = createTRPCClient<AppRouter>({
  links: [
    splitLink({
      condition: (op) => op.type === "subscription",
      true: unstable_httpSubscriptionLink({
        url: env.VITE_API_URL,
      }),
      false: httpBatchLink({
        url: env.VITE_API_URL,
      }),
    }),
  ],
});
