import {
  Navigate,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { AppHeader } from "./components/app-header";
import { DeploymentDetailsPage } from "./pages/deployment-details";
import { DeploymentsPage } from "./pages/deployments";
import { UploadPage } from "./pages/upload";

function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <Outlet />
    </div>
  );
}

const rootRoute = createRootRoute({
  component: AppLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <Navigate to="/deployments" />,
});

const uploadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/upload",
  component: UploadPage,
});

const deploymentsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/deployments",
  component: DeploymentsPage,
});

export const deploymentDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/deployments/$deploymentId",
  component: DeploymentDetailsPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  uploadRoute,
  deploymentsRoute,
  deploymentDetailsRoute,
]);

export const router = createRouter({
  routeTree,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
