#!/bin/sh

set -eu

BUILDKIT_HOST="${BUILDKIT_HOST:-unix:///run/buildkit/buildkitd.sock}"
BUILDKIT_ROOT="${BUILDKIT_ROOT:-/var/lib/buildkit}"
BUILDKIT_LOG="${BUILDKIT_LOG:-/tmp/buildkitd.log}"

mkdir -p /run/buildkit "$BUILDKIT_ROOT"

echo "[builder-entrypoint] Starting embedded BuildKit daemon"
buildkitd --root "$BUILDKIT_ROOT" --addr "$BUILDKIT_HOST" >"$BUILDKIT_LOG" 2>&1 &
BUILDKITD_PID=$!

cleanup() {
  echo "[builder-entrypoint] Stopping embedded BuildKit daemon"
  kill "$BUILDKITD_PID" 2>/dev/null || true
  wait "$BUILDKITD_PID" 2>/dev/null || true
}

trap cleanup INT TERM EXIT

echo "[builder-entrypoint] Waiting for BuildKit to become ready"
i=0
while [ "$i" -lt 30 ]; do
  if buildctl --addr "$BUILDKIT_HOST" debug workers >/dev/null 2>&1; then
    echo "[builder-entrypoint] BuildKit is ready"
    exec node dist/index.mjs
  fi

  if ! kill -0 "$BUILDKITD_PID" 2>/dev/null; then
    echo "[builder-entrypoint] Embedded BuildKit daemon exited unexpectedly"
    cat "$BUILDKIT_LOG"
    exit 1
  fi

  i=$((i + 1))
  sleep 1
done

echo "[builder-entrypoint] Timed out waiting for BuildKit"
cat "$BUILDKIT_LOG"
exit 1
