import { useQuery } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { trpcClient } from "./trpc";

function Shell() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8">
        <header className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.35em] text-cyan-300">Deeploy</p>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white md:text-5xl">
              A monorepo foundation for code intake and review workflows.
            </h1>
          </div>

          <nav className="flex gap-3 text-sm text-slate-300">
            <Link
              to="/"
              className="rounded-full border border-white/10 px-4 py-2 transition hover:border-cyan-300 hover:text-white"
              activeProps={{ className: "rounded-full border border-cyan-300 px-4 py-2 text-white" }}
            >
              Overview
            </Link>
            <Link
              to="/upload"
              className="rounded-full border border-white/10 px-4 py-2 transition hover:border-cyan-300 hover:text-white"
              activeProps={{ className: "rounded-full border border-cyan-300 px-4 py-2 text-white" }}
            >
              Intake
            </Link>
          </nav>
        </header>

        <main className="flex-1 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function HomePage() {
  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: () => trpcClient.health.check.query(),
  });

  return (
    <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-cyan-950/30">
        <p className="text-sm text-cyan-300">Blueprint applied</p>
        <h2 className="mt-3 text-2xl font-semibold text-white">Workspace ready for vertical slices.</h2>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">
          The repo now mirrors the starter's monorepo shape while using your stack: Fastify + tRPC on the server and Vite + React + TanStack Router + Query + Tailwind on the client.
        </p>
      </div>

      <div className="rounded-3xl border border-cyan-400/20 bg-cyan-400/10 p-8">
        <p className="text-sm text-cyan-200">Service status</p>
        <div className="mt-4 space-y-3 text-sm text-slate-100">
          <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3">
            <span>tRPC health check</span>
            <span className="font-medium text-cyan-200">
              {healthQuery.isPending
                ? "Checking"
                : healthQuery.isError
                  ? "Offline"
                  : healthQuery.data.status}
            </span>
          </div>
          <p className="text-slate-300">
            {healthQuery.isError
              ? "Start the Fastify server on port 4000 to complete the connection."
              : "The frontend is calling the shared tRPC contract successfully."}
          </p>
        </div>
      </div>
    </section>
  );
}

function UploadPage() {
  return (
    <section className="grid gap-6 md:grid-cols-2">
      <article className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <p className="text-sm text-cyan-300">Next slice</p>
        <h2 className="mt-3 text-2xl font-semibold text-white">ZIP source ingestion</h2>
        <p className="mt-4 text-sm leading-7 text-slate-300">
          The shared API package already includes a schema branch for zip uploads, so the next step is wiring multipart handling and storage inside the server app.
        </p>
      </article>

      <article className="rounded-3xl border border-white/10 bg-white/5 p-8">
        <p className="text-sm text-cyan-300">Next slice</p>
        <h2 className="mt-3 text-2xl font-semibold text-white">Git URL intake</h2>
        <p className="mt-4 text-sm leading-7 text-slate-300">
          The same shared contract also reserves a Git URL variant so the first real submission flow can stay fully typesafe across client and server.
        </p>
      </article>
    </section>
  );
}

const rootRoute = createRootRoute({
  component: Shell,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});

const uploadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/upload",
  component: UploadPage,
});

const routeTree = rootRoute.addChildren([indexRoute, uploadRoute]);

export const router = createRouter({
  routeTree,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
