import test from "node:test";
import assert from "node:assert/strict";

import { appendFailureLogLines, splitFailureLogLines } from "./failure-logs.js";
import {
  classifyBuildkitLine,
  createBuildkitLogProcessor,
} from "./buildkit-logs.js";

test("collapses consecutive DONE lines into one summary", () => {
  const processor = createBuildkitLogProcessor();

  for (let index = 1; index <= 10; index += 1) {
    assert.deepEqual(processor.handleLine(`#${index} DONE 0.${index}s`), []);
  }

  assert.deepEqual(processor.flush(), ["Completed 10 build steps"]);
});

test("flushes DONE summary before next visible line", () => {
  const processor = createBuildkitLogProcessor();

  assert.deepEqual(processor.handleLine("#1 DONE 0.8s"), []);
  assert.deepEqual(processor.handleLine("#2 [2/4] RUN pnpm install"), [
    "Completed 1 build step",
    "[2/4] RUN pnpm install",
  ]);
});

test("keeps export completion lines visible", () => {
  assert.deepEqual(
    classifyBuildkitLine("#8 exporting layers 1.2s done"),
    { kind: "visible", message: "exporting layers 1.2s done" },
  );
});

test("keeps warnings and errors from command output", () => {
  assert.deepEqual(
    classifyBuildkitLine("#5 12.4 WARN deprecated left-pad"),
    { kind: "visible", message: "WARN deprecated left-pad" },
  );
  assert.deepEqual(
    classifyBuildkitLine("#5 12.4 fetched package metadata"),
    { kind: "drop" },
  );
});

test("drops transfer progress noise", () => {
  assert.deepEqual(
    classifyBuildkitLine("#3 sha256:abc123 12.50MB / 45.12MB"),
    { kind: "drop" },
  );
});

test("keeps unprefixed buildkit failure summaries visible", () => {
  assert.deepEqual(classifyBuildkitLine("ERROR: failed to solve: process exited 1"), {
    kind: "visible",
    message: "ERROR: failed to solve: process exited 1",
  });
  assert.deepEqual(classifyBuildkitLine("failed to solve: rpc error: code = Unknown"), {
    kind: "visible",
    message: "failed to solve: rpc error: code = Unknown",
  });
});

test("handles visible build output from mixed streams the same way", () => {
  const processor = createBuildkitLogProcessor();

  assert.deepEqual(processor.handleLine("#1 [1/2] RUN pnpm install"), [
    "[1/2] RUN pnpm install",
  ]);
  assert.deepEqual(processor.handleLine("ERROR: failed to solve: process exited 1"), [
    "ERROR: failed to solve: process exited 1",
  ]);
});

test("splits multiline command failure into ordered log lines", async () => {
  const calls: Array<{
    deploymentId: string;
    level: string;
    message: string;
    step: string;
  }> = [];

  assert.deepEqual(
    splitFailureLogLines("Command failed: pnpm build\nsrc/main.ts:12:1 error\nBuild exited"),
    [
      "Command failed: pnpm build",
      "src/main.ts:12:1 error",
      "Build exited",
    ],
  );

  await appendFailureLogLines(
    "dep_123",
    "build",
    "Command failed: pnpm build\nsrc/main.ts:12:1 error\nBuild exited",
    async (deploymentId, step, level, message) => {
      calls.push({ deploymentId, level, message, step });
    },
  );

  assert.deepEqual(calls, [
    {
      deploymentId: "dep_123",
      level: "error",
      message: "Command failed: pnpm build",
      step: "build",
    },
    {
      deploymentId: "dep_123",
      level: "error",
      message: "src/main.ts:12:1 error",
      step: "build",
    },
    {
      deploymentId: "dep_123",
      level: "error",
      message: "Build exited",
      step: "build",
    },
  ]);
});
