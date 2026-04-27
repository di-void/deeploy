export type BuildkitEvent =
  | { kind: "visible"; message: string }
  | { kind: "done" }
  | { kind: "drop" };

function cleanBuildkitMessage(line: string): string {
  return line.replace(/^#\d+\s+/, "").trim();
}

function summarizeDoneRun(count: number): string {
  return count === 1 ? "Completed 1 build step" : `Completed ${count} build steps`;
}

export function createBuildkitLogProcessor() {
  let pendingDoneCount = 0;

  function flushDoneSummary() {
    if (pendingDoneCount === 0) {
      return [];
    }

    const summary = summarizeDoneRun(pendingDoneCount);
    pendingDoneCount = 0;
    return [summary];
  }

  return {
    handleLine(line: string) {
      const event = classifyBuildkitLine(line);

      if (event.kind === "drop") {
        return [];
      }

      if (event.kind === "done") {
        pendingDoneCount += 1;
        return [];
      }

      return [...flushDoneSummary(), event.message];
    },
    flush() {
      return flushDoneSummary();
    },
  };
}

export function classifyBuildkitLine(line: string): BuildkitEvent {
  const trimmedLine = line.trim();

  if (trimmedLine.length === 0) {
    return { kind: "drop" };
  }

  if (
    /^#\d+\s+sha256:\S+\s+[\d.]+[A-Za-z]*B?\s*\/\s*[\d.]+[A-Za-z]*B/.test(line)
  ) {
    return { kind: "drop" };
  }

  if (/^#\d+\s+sha256:\S+\s*$/.test(line)) {
    return { kind: "drop" };
  }

  if (/^#\d+\s+extracting\s+sha256:/.test(line)) {
    return { kind: "drop" };
  }

  if (/^#\d+\s+exporting layers\s*$/.test(line)) {
    return { kind: "drop" };
  }

  if (/^#\d+\s+\[/.test(line)) {
    return { kind: "visible", message: cleanBuildkitMessage(line) };
  }

  if (/^#\d+\s+DONE\s+/i.test(line)) {
    return { kind: "done" };
  }

  if (/^#\d+\s+ERROR/i.test(line)) {
    return { kind: "visible", message: cleanBuildkitMessage(line) };
  }

  if (
    /^#\d+\s+exporting\s+(manifest|config|layers\s+[\d.]+s\s+done)/.test(line)
  ) {
    return { kind: "visible", message: cleanBuildkitMessage(line) };
  }

  if (/^#\d+\s+[\d.]+\s+/.test(line)) {
    const content = line.replace(/^#\d+\s+[\d.]+\s+/, "").trim();
    return /warn|error/i.test(content)
      ? { kind: "visible", message: content }
      : { kind: "drop" };
  }

  if (/^error:/i.test(trimmedLine) || /^failed to solve:/i.test(trimmedLine)) {
    return { kind: "visible", message: trimmedLine };
  }

  return { kind: "drop" };
}
