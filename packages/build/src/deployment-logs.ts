export type DeploymentLogClass = "" | "success" | "warn" | "error" | "info";

export type DeploymentLogItemShape = {
  time: string;
  step: string;
  msg: string;
  cls: DeploymentLogClass;
};

export type LiveDeploymentLogRecord = {
  emittedAt: string;
  step: string;
  level: string;
  message: string;
};

export type ArchivedDeploymentLogRecord = {
  emittedAt?: string;
  time?: string;
  step: string;
  level: string;
  message: string;
};

export function formatDeploymentLogTime(emittedAt: string) {
  return emittedAt.replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

export function mapDeploymentLogLevel(level: string): DeploymentLogClass {
  switch (level) {
    case "success":
    case "warn":
    case "error":
    case "info":
      return level;
    default:
      return "";
  }
}

export function normalizeArchivedDeploymentLogRecord(
  record: ArchivedDeploymentLogRecord,
): LiveDeploymentLogRecord {
  return {
    emittedAt: record.emittedAt ?? record.time ?? "",
    step: record.step,
    level: record.level,
    message: record.message,
  };
}

export function toDeploymentLogItem(
  record: LiveDeploymentLogRecord,
): DeploymentLogItemShape {
  return {
    time: formatDeploymentLogTime(record.emittedAt),
    step: record.step,
    msg: record.message,
    cls: mapDeploymentLogLevel(record.level),
  };
}
