export type UploadMockStep = {
  at: number;
  step: string;
  msg: string;
  cls: "" | "success" | "warn" | "error" | "info";
};

export const mockGitSteps: UploadMockStep[] = [
  { at: 0, step: "clone", msg: "Cloning repository", cls: "" },
  { at: 500, step: "clone", msg: "HEAD -> a1b2c3d (main)", cls: "info" },
  { at: 900, step: "install", msg: "npm install", cls: "" },
  { at: 1700, step: "install", msg: "added 847 packages in 4.3s", cls: "" },
  { at: 2300, step: "build", msg: "npm run build", cls: "" },
  {
    at: 2900,
    step: "build",
    msg: "webpack --mode production",
    cls: "",
  },
  { at: 3500, step: "build", msg: "asset main.js 244 KiB [emitted]", cls: "" },
  {
    at: 4000,
    step: "build",
    msg: "WARNING bundle size exceeds limit",
    cls: "warn",
  },
  {
    at: 4600,
    step: "build",
    msg: "compiled with 1 warning",
    cls: "warn",
  },
  { at: 5200, step: "deploy", msg: "Packaging artifacts", cls: "" },
  { at: 5900, step: "deploy", msg: "Uploading to edge · us-east-1", cls: "" },
  { at: 6700, step: "deploy", msg: "Health check passed", cls: "" },
  { at: 7400, step: "deploy", msg: "Deployment complete", cls: "success" },
  {
    at: 7800,
    step: "done",
    msg: "-> https://my-app.deeploy.run",
    cls: "success",
  },
];
