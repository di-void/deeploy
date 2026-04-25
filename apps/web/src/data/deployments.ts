export type DeploymentStatus =
  | "queued"
  | "building"
  | "live"
  | "failed"
  | "warning";

export type DeploymentLog = {
  time: string;
  step: string;
  msg: string;
  cls: "" | "success" | "warn" | "error" | "info";
};

export type DeploymentRecord = {
  id: string;
  project: string;
  source: string;
  branch: string;
  status: DeploymentStatus;
  duration: string;
  region: string;
  startedAt: string;
  url: string;
  commit: string;
  summary: string;
  logs: DeploymentLog[];
};

export const deploymentRecords: DeploymentRecord[] = [
  {
    id: "DEP-1048",
    project: "my-application",
    source: "GitHub",
    branch: "main",
    status: "live",
    duration: "7.84s",
    region: "us-east-1",
    startedAt: "2026-04-23 09:18 UTC",
    url: "https://my-app-1048.deeploy.run",
    commit: "9f8c21a",
    summary: "Production rollout completed after asset upload and health checks.",
    logs: [
      { time: "0.08s", step: "clone", msg: "Repository fetched from origin/main", cls: "" },
      { time: "0.46s", step: "install", msg: "pnpm install --frozen-lockfile", cls: "info" },
      { time: "2.11s", step: "install", msg: "Resolved 847 packages", cls: "" },
      { time: "3.28s", step: "build", msg: "pnpm build", cls: "info" },
      { time: "5.64s", step: "build", msg: "vite v7.3.2 building client environment for production", cls: "" },
      { time: "6.42s", step: "deploy", msg: "Artifacts uploaded to us-east-1 edge", cls: "" },
      { time: "7.84s", step: "health", msg: "Health check passed", cls: "success" },
    ],
  },
  {
    id: "DEP-1047",
    project: "my-application",
    source: "ZIP Upload",
    branch: "release/candidate",
    status: "warning",
    duration: "11.32s",
    region: "eu-west-1",
    startedAt: "2026-04-22 17:42 UTC",
    url: "https://my-app-1047.deeploy.run",
    commit: "manual",
    summary: "Deployment passed with a bundle size warning during the build step.",
    logs: [
      { time: "0.11s", step: "extract", msg: "Archive unpacked", cls: "" },
      { time: "0.89s", step: "install", msg: "npm install", cls: "info" },
      { time: "4.37s", step: "build", msg: "webpack --mode production", cls: "" },
      { time: "8.93s", step: "build", msg: "asset main.js 612 KiB [emitted]", cls: "warn" },
      { time: "9.24s", step: "build", msg: "WARNING bundle size exceeds recommended limit", cls: "warn" },
      { time: "10.77s", step: "deploy", msg: "Deployment uploaded to eu-west-1", cls: "" },
      { time: "11.32s", step: "health", msg: "Release promoted to live", cls: "success" },
    ],
  },
  {
    id: "DEP-1046",
    project: "my-application",
    source: "GitHub",
    branch: "feat/dashboard-nav",
    status: "failed",
    duration: "4.91s",
    region: "us-east-1",
    startedAt: "2026-04-22 11:05 UTC",
    url: "-",
    commit: "3b72d10",
    summary: "Build failed because the production bundle referenced a missing asset.",
    logs: [
      { time: "0.09s", step: "clone", msg: "Repository fetched from origin/feat/dashboard-nav", cls: "" },
      { time: "0.71s", step: "install", msg: "pnpm install --frozen-lockfile", cls: "info" },
      { time: "2.89s", step: "build", msg: "pnpm build", cls: "info" },
      { time: "4.31s", step: "build", msg: "Could not resolve ./assets/nav-logo.svg", cls: "error" },
      { time: "4.91s", step: "build", msg: "Build exited with code 1", cls: "error" },
    ],
  },
  {
    id: "DEP-1045",
    project: "my-application",
    source: "GitHub",
    branch: "main",
    status: "building",
    duration: "2.14s",
    region: "ap-south-1",
    startedAt: "2026-04-21 21:27 UTC",
    url: "Pending",
    commit: "1ca0ee2",
    summary: "Install and build steps are still in progress for the active release.",
    logs: [
      { time: "0.06s", step: "clone", msg: "Repository fetched from origin/main", cls: "" },
      { time: "0.48s", step: "install", msg: "pnpm install --frozen-lockfile", cls: "info" },
      { time: "1.73s", step: "install", msg: "Linked workspace packages", cls: "" },
      { time: "2.14s", step: "build", msg: "Waiting for build output...", cls: "info" },
    ],
  },
];

export const statusCopy: Record<DeploymentStatus, string> = {
  queued: "Queued",
  live: "Live",
  failed: "Failed",
  building: "Building",
  warning: "Warning",
};

export function getDeploymentById(deploymentId: string) {
  return deploymentRecords.find((deployment) => deployment.id === deploymentId);
}
