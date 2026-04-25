import { spawn } from "node:child_process";

export type RunCommandOptions = {
  args: string[];
  command: string;
  cwd: string;
  env?: Record<string, string | undefined>;
  logPrefix?: string;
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

export async function runCommand({ args, command, cwd, env, logPrefix }: RunCommandOptions) {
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

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();

      stdout += text;
      emitCommandOutput(commandLabel, text, "log");
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();

      stderr += text;
      emitCommandOutput(commandLabel, text, "error");
    });

    child.on("error", (error) => {
      reject(
        new Error(`Command failed to start: ${toCommandString(command, args)} (${getErrorMessage(error)})`),
      );
    });

    child.on("close", (code) => {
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
    });
  });
}
