import { spawn } from "node:child_process";

export type RunCommandOptions = {
  args: string[];
  command: string;
  cwd: string;
  env?: Record<string, string | undefined>;
  logPrefix?: string;
  onLine?: (line: string, stream: "stdout" | "stderr") => void;
  timeoutMs?: number;
};

export function toCommandString(command: string, args: string[]) {
  return [command, ...args].join(" ");
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

export function emitCommandOutput(prefix: string, chunk: string, method: "error" | "log") {
  for (const line of chunk.split(/\r?\n/)) {
    const message = line.trim();

    if (message.length === 0) {
      continue;
    }

    console[method](`${prefix} ${message}`);
  }
}

export async function runCommand({
  args,
  command,
  cwd,
  env,
  logPrefix,
  onLine,
  timeoutMs,
}: RunCommandOptions) {
  return await new Promise<{ stderr: string; stdout: string }>((resolve, reject) => {
    const commandLabel = logPrefix ?? `[builder:${command}]`;

    console.log(`${commandLabel} Starting`, {
      command: toCommandString(command, args),
      cwd,
    });

    const child = spawn(command, args, {
      cwd,
      env: {
        ...process.env,
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let finalized = false;
    let exitCode: number | null = null;
    let exitFallbackTimer: NodeJS.Timeout | null = null;
    let commandTimeoutTimer: NodeJS.Timeout | null = null;
    let killFallbackTimer: NodeJS.Timeout | null = null;

    function clearTimers() {
      if (exitFallbackTimer) {
        clearTimeout(exitFallbackTimer);
        exitFallbackTimer = null;
      }

      if (commandTimeoutTimer) {
        clearTimeout(commandTimeoutTimer);
        commandTimeoutTimer = null;
      }

      if (killFallbackTimer) {
        clearTimeout(killFallbackTimer);
        killFallbackTimer = null;
      }
    }

    function finish(code: number | null) {
      if (finalized) {
        return;
      }

      finalized = true;
      clearTimers();

      if (code === 0) {
        console.log(`${commandLabel} Completed successfully`);
        resolve({ stderr, stdout });
        return;
      }

      const details = stderr.trim() || stdout.trim() || `exit code ${code ?? "unknown"}`;
      console.error(`${commandLabel} Failed`, {
        code,
        details,
      });
      reject(
        new Error(`Command failed: ${toCommandString(command, args)}\n${details}`),
      );
    }

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();

      stdout += text;
      emitCommandOutput(commandLabel, text, "log");

      if (onLine) {
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();

          if (trimmed.length > 0) {
            onLine(trimmed, "stdout");
          }
        }
      }
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();

      stderr += text;
      emitCommandOutput(commandLabel, text, "error");

      if (onLine) {
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();

          if (trimmed.length > 0) {
            onLine(trimmed, "stderr");
          }
        }
      }
    });

    child.on("error", (error) => {
      clearTimers();

      reject(
        new Error(`Command failed to start: ${toCommandString(command, args)} (${getErrorMessage(error)})`),
      );
    });

    if (timeoutMs) {
      commandTimeoutTimer = setTimeout(() => {
        if (finalized) {
          return;
        }

        const details = stderr.trim() || stdout.trim() || "No output captured before timeout.";
        const timeoutMessage =
          `Command timed out after ${timeoutMs}ms: ${toCommandString(command, args)}\n${details}`;

        console.error(`${commandLabel} Timed out`, {
          cwd,
          timeoutMs,
        });

        child.kill("SIGTERM");
        killFallbackTimer = setTimeout(() => {
          if (!finalized) {
            child.kill("SIGKILL");
          }
        }, 5000);

        finalized = true;
        clearTimers();
        reject(new Error(timeoutMessage));
      }, timeoutMs);
    }

    child.on("exit", (code) => {
      exitCode = code;
      exitFallbackTimer = setTimeout(() => {
        finish(exitCode);
      }, 1000);
    });

    child.on("close", (code) => {
      finish(code);
    });
  });
}
