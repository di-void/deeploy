import test from "node:test";
import assert from "node:assert/strict";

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
