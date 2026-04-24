import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { SidebarSection } from "../components/sidebar";

const sourceButtonBaseClass =
  "flex-1 bg-transparent px-[9px] py-[9px] text-center text-[11px] tracking-[0.08em] text-ink-mid transition-all";
const sourceButtonActiveClass = "bg-ink text-bg";
const fieldClass = "mb-3.5 last:mb-0";
const fieldLabelClass =
  "mb-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-light";
const inputClass =
  "w-full border border-border bg-bg px-2.5 py-2 text-[12px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink";
const envInputClass =
  "w-full border border-border bg-bg px-2 py-[7px] text-[11px] text-ink outline-none transition-colors placeholder:text-ink-light focus:border-ink";
const pipelineBaseClass =
  "flex items-center gap-2 pr-4 text-[11px] tracking-[0.1em] text-ink-light first:pl-0";
const pipelineDoneClass = "text-success";
const pipelineActiveClass = "text-ink";
const pipelineNumberBaseClass =
  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-border-dark text-[10px] transition-all";
const pipelineNumberDoneClass = "border-success bg-success text-bg";
const pipelineNumberActiveClass = "border-ink bg-ink text-bg";
const logMessageClassNames: Record<LogStep["cls"], string> = {
  "": "text-ink",
  success: "text-success",
  warn: "text-warn",
  error: "text-error",
  info: "text-info",
};

type SourceMode = "zip" | "git";

type LogStep = {
  at: number;
  stage: number;
  step: string;
  msg: string;
  cls: "" | "success" | "warn" | "error" | "info";
};

const steps: LogStep[] = [
  { at: 0, stage: 0, step: "clone", msg: "Cloning repository", cls: "" },
  {
    at: 500,
    stage: 0,
    step: "clone",
    msg: "HEAD -> a1b2c3d (main)",
    cls: "info",
  },
  { at: 900, stage: 1, step: "install", msg: "npm install", cls: "" },
  {
    at: 1700,
    stage: 1,
    step: "install",
    msg: "added 847 packages in 4.3s",
    cls: "",
  },
  { at: 2300, stage: 2, step: "build", msg: "npm run build", cls: "" },
  {
    at: 2900,
    stage: 2,
    step: "build",
    msg: "webpack --mode production",
    cls: "",
  },
  {
    at: 3500,
    stage: 2,
    step: "build",
    msg: "asset main.js 244 KiB [emitted]",
    cls: "",
  },
  {
    at: 4000,
    stage: 2,
    step: "build",
    msg: "WARNING bundle size exceeds limit",
    cls: "warn",
  },
  {
    at: 4600,
    stage: 2,
    step: "build",
    msg: "compiled with 1 warning",
    cls: "warn",
  },
  { at: 5200, stage: 3, step: "deploy", msg: "Packaging artifacts", cls: "" },
  {
    at: 5900,
    stage: 3,
    step: "deploy",
    msg: "Uploading to edge · us-east-1",
    cls: "",
  },
  { at: 6700, stage: 3, step: "deploy", msg: "Health check passed", cls: "" },
  {
    at: 7400,
    stage: 3,
    step: "deploy",
    msg: "Deployment complete",
    cls: "success",
  },
  {
    at: 7800,
    stage: 3,
    step: "done",
    msg: "-> https://my-app.deeploy.run",
    cls: "success",
  },
];

export function UploadPage() {
  const [mode, setMode] = useState<SourceMode>("zip");
  const [envRows, setEnvRows] = useState([{ id: 1 }, { id: 2 }]);
  const [fileName, setFileName] = useState("");
  const [running, setRunning] = useState(false);
  const [buildRef, setBuildRef] = useState("-");
  const [elapsed, setElapsed] = useState("-");
  const [visibleSteps, setVisibleSteps] = useState<LogStep[]>([]);
  const [currentStage, setCurrentStage] = useState(-1);
  const [finished, setFinished] = useState(false);
  const startTimeRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [visibleSteps, finished]);

  useEffect(() => {
    if (!running || startTimeRef.current === null) {
      return undefined;
    }

    const tick = window.setInterval(() => {
      if (startTimeRef.current !== null) {
        const ms = Date.now() - startTimeRef.current;
        setElapsed(`${(ms / 1000).toFixed(2)}s`);
      }
    }, 50);

    return () => window.clearInterval(tick);
  }, [running]);

  useEffect(() => {
    if (!running || startTimeRef.current === null) {
      return undefined;
    }

    const timers = steps.map((step, index) =>
      window.setTimeout(() => {
        setCurrentStage(step.stage);
        setVisibleSteps((current) => [...current, step]);

        if (index === steps.length - 1) {
          setRunning(false);
          setFinished(true);
          setCurrentStage(3);
        }
      }, step.at),
    );

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [running]);

  function addVar() {
    setEnvRows((current) => [...current, { id: Date.now() + current.length }]);
  }

  function removeVar(id: number) {
    setEnvRows((current) => current.filter((row) => row.id !== id));
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0];
    setFileName(nextFile?.name ?? "");
  }

  function deploy() {
    if (running) {
      return;
    }

    setRunning(true);
    setFinished(false);
    setVisibleSteps([]);
    setCurrentStage(-1);
    setBuildRef(`#${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
    startTimeRef.current = Date.now();
    setElapsed("0.00s");
  }

  function stageClass(stage: number) {
    if (currentStage > stage || (finished && stage === 3)) {
      return `${pipelineBaseClass} ${pipelineDoneClass}`;
    }

    if (currentStage === stage) {
      return `${pipelineBaseClass} ${pipelineActiveClass}`;
    }

    return pipelineBaseClass;
  }

  function stageNumberClass(stage: number) {
    if (currentStage > stage || (finished && stage === 3)) {
      return `${pipelineNumberBaseClass} ${pipelineNumberDoneClass}`;
    }

    if (currentStage === stage) {
      return `${pipelineNumberBaseClass} ${pipelineNumberActiveClass}`;
    }

    return pipelineNumberBaseClass;
  }

  return (
    <div className="grid flex-1 grid-cols-[360px_minmax(0,1fr)] overflow-hidden max-[980px]:grid-cols-1">
      <div className="sidebar-scroll flex flex-col overflow-y-auto border-r border-border bg-surface max-[980px]:border-r-0 max-[980px]:border-b">
        <SidebarSection label="Source">
          <div className="mb-[18px] flex border border-border-dark">
            <button
              className={`${sourceButtonBaseClass} ${mode === "zip" ? sourceButtonActiveClass : ""}`}
              id="btn-zip"
              type="button"
              onClick={() => setMode("zip")}
            >
              ZIP UPLOAD
            </button>
            <button
              className={`${sourceButtonBaseClass} ${mode === "git" ? sourceButtonActiveClass : ""}`}
              id="btn-git"
              type="button"
              onClick={() => setMode("git")}
            >
              GIT URL
            </button>
          </div>

          <div className={mode !== "zip" ? "hidden" : undefined}>
            <label
              className="relative block cursor-pointer border-[1.5px] border-dashed border-border-dark px-5 py-8 text-center transition-all hover:border-ink hover:bg-white/3"
              id="drop"
            >
              <input type="file" accept=".zip" onChange={handleFile} />
              <div className="mb-2.5 text-[28px]">⬡</div>
              <div className="mb-1 text-[12.5px] text-ink">
                Drop your .zip here
              </div>
              <div className="text-[11px] text-ink-light">
                or click to browse · max 500 MB
              </div>
              <div
                className="mt-3 text-[11px] text-success"
                id="dfile"
                hidden={!fileName}
              >
                {fileName ? `✓ ${fileName}` : ""}
              </div>
            </label>
          </div>

          <div className={mode === "git" ? "block" : "hidden"} id="git-pane">
            <div className={fieldClass}>
              <div className={fieldLabelClass}>Repository URL</div>
              <input
                className={inputClass}
                type="text"
                placeholder="https://github.com/user/repo"
              />
            </div>
            <div className={fieldClass}>
              <div className={fieldLabelClass}>Branch</div>
              <input className={inputClass} type="text" placeholder="main" />
            </div>
          </div>
        </SidebarSection>

        <SidebarSection label="Commands">
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Build</div>
            <input
              className={inputClass}
              type="text"
              placeholder="npm run build"
            />
          </div>
          <div className={fieldClass}>
            <div className={fieldLabelClass}>Start</div>
            <input className={inputClass} type="text" placeholder="npm start" />
          </div>
        </SidebarSection>

        <SidebarSection label="Environment Variables">
          <div className="mb-3" id="env-rows">
            {envRows.map((row) => (
              <div
                key={row.id}
                className="mb-1.5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24px] gap-1.5 max-[640px]:grid-cols-1 max-[640px]:gap-1"
                id={`ev${row.id}`}
              >
                <input
                  className={envInputClass}
                  type="text"
                  placeholder="KEY"
                />
                <input
                  className={envInputClass}
                  type="text"
                  placeholder="value"
                />
                <button
                  className="cursor-pointer border-0 bg-transparent text-[16px] leading-none text-ink-light transition-colors hover:text-error"
                  type="button"
                  onClick={() => removeVar(row.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            className="w-full cursor-pointer border border-border bg-transparent px-3 py-[7px] text-left text-[11px] tracking-[0.05em] text-ink-mid transition-all hover:border-ink hover:text-ink"
            type="button"
            onClick={addVar}
          >
            + Add variable
          </button>
        </SidebarSection>

        <div className="mt-auto px-7 py-6 max-[640px]:px-[18px]">
          <button
            className="inline-block w-full cursor-pointer border-0 bg-ink px-[13px] py-[13px] text-center text-[12px] tracking-[0.1em] text-bg transition-opacity hover:opacity-[0.85] disabled:cursor-not-allowed disabled:opacity-35"
            id="dep-btn"
            type="button"
            onClick={deploy}
            disabled={running}
          >
            DEPLOY NOW →
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-col overflow-hidden bg-bg">
        <div className="flex items-center gap-4 border-b border-border bg-surface px-7 py-3 max-[640px]:px-[18px]">
          <span className="font-display text-[15px] font-semibold">
            Build Output
          </span>
          <span className="text-[11px] text-ink-mid" id="build-ref">
            {buildRef}
          </span>
          <span className="ml-auto text-[11px] text-ink-light" id="elapsed">
            {elapsed}
          </span>
        </div>

        <div
          className="log-scrollbar flex-1 overflow-y-auto px-7 py-6 max-[640px]:px-[18px]"
          id="log-scroll"
          ref={scrollRef}
        >
          {!running && visibleSteps.length === 0 ? (
            <div
              className="flex h-full flex-col items-center justify-center gap-2 text-center text-ink-light"
              id="log-empty"
            >
              <div className="font-display mb-1 text-[20px] text-ink">
                No deployment yet
              </div>
              <div>Configure your source and click Deploy Now to begin</div>
            </div>
          ) : (
            <>
              {visibleSteps.map((step) => (
                <div
                  key={`${step.at}-${step.step}`}
                  className="grid animate-[slide-in_0.15s_forwards] grid-cols-[48px_100px_minmax(0,1fr)] gap-4 text-[12px] leading-[1.8] opacity-0 max-[640px]:grid-cols-1 max-[640px]:gap-1"
                >
                  <span className="text-ink-light">{elapsed}</span>
                  <span className="text-ink-mid">{step.step}</span>
                  <span className={logMessageClassNames[step.cls]}>
                    {step.msg}
                  </span>
                </div>
              ))}
              {finished ? (
                <div className="grid animate-[slide-in_0.15s_forwards] grid-cols-[48px_100px_minmax(0,1fr)] gap-4 text-[12px] leading-[1.8] opacity-0 max-[640px]:grid-cols-1 max-[640px]:gap-1">
                  <span className="text-ink-light">{elapsed}</span>
                  <span className="text-ink-mid">—</span>
                  <span className="text-ink">
                    <span className="inline-block h-3 w-1.5 align-middle animate-[blink_1s_step-end_infinite] bg-ink" />
                  </span>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
