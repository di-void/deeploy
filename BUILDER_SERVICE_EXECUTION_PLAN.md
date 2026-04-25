# Builder Service Execution Plan

This checklist captures the agreed implementation path for adding a dedicated builder worker that processes queued ZIP uploads and produces OCI image artifacts.

## Execution Checklist

1. Define the service scope and naming.
   - Create a new app at `apps/builder`.
   - Keep first release scope to ZIP uploads only.
   - Keep queue payload shape extensible for future Git source support.
   - Set deployment lifecycle to `queued -> building -> live/failed/warning`.

2. Add Redis + BullMQ foundations.
   - Add `redis` service to `docker-compose.yml`.
   - Add BullMQ dependency where needed (`apps/server` producer, `apps/builder` consumer).
   - Define Redis env variables for both apps.
   - Ensure local dev wiring matches Docker Compose hostnames.

3. Create a shared build contract package.
   - Add `packages/build` for queue constants and typed job payloads.
   - Define a queue name (for example: `build-jobs`).
   - Define payload fields for ZIP builds:
     - deployment id
     - source type
     - uploaded object bucket/key
     - filename/content metadata
     - optional build/start command overrides
   - Add artifact key helpers for consistent MinIO object paths.

4. Extend deployment domain and schema.
   - Update `packages/db/src/domain.ts` to add `queued` status.
   - Update `packages/db/src/schema.ts` for build artifact metadata:
     - `artifactBucket`
     - `artifactObjectKey`
     - `artifactContentType`
     - `artifactSizeBytes`
     - `imageTag`
     - optional `imageDigest`
   - Add a Drizzle migration for all schema changes.

5. Update server deployment creation flow.
   - In `apps/server/src/services/deployments.ts`, create ZIP deployments as `queued`.
   - Enqueue a BullMQ build job immediately after deployment record creation.
   - Add an initial queue log entry in `deployment_logs`.
   - Handle enqueue failures safely (mark failed or rollback with clear error handling).

6. Add internal MinIO operations for builder workflows.
   - Reuse or extract shared MinIO client setup for server and builder.
   - Implement source artifact download from upload bucket.
   - Implement build artifact upload to a dedicated artifact bucket.
   - Keep upload bucket and artifact bucket separate.

7. Implement the `apps/builder` worker app.
   - Add app scripts: `dev`, `build`, `start`, `typecheck`.
   - Add env contract for:
     - Redis connection
     - MinIO endpoint/credentials
     - upload bucket
     - artifact bucket
     - temporary working directory
     - `BUILDKIT_HOST`
   - Implement BullMQ worker processing pipeline:
     - fetch deployment context
     - update status to `building`
     - download ZIP to temp directory
     - extract archive
     - analyze source with Railpack
     - build OCI image with Railpack
     - export image as OCI tarball
     - upload OCI tarball to artifact bucket
     - update deployment status and metadata
     - write structured deployment logs per step

8. Add BuildKit and artifact bucket infra.
   - Add a BuildKit service to `docker-compose.yml`.
   - Add artifact bucket bootstrap (similar to upload bucket bootstrap).
   - Pass BuildKit and bucket env vars to builder.
   - Keep both buckets private.

9. Keep live log streaming out of scope for now.
   - Do not implement Redis pub/sub or SSE streaming in this phase.
   - Store all job progress in `deployment_logs` so UI can still poll details.
   - Reserve Redis streaming channels for a follow-up service.

10. Verify the end-to-end queue and builder flow.
    - Upload ZIP from the web app.
    - Confirm server writes deployment as `queued`.
    - Confirm BullMQ enqueues and builder picks up the job.
    - Confirm status transitions to `building`, then terminal status.
    - Confirm OCI tar artifact is uploaded to the artifact bucket.
    - Confirm deployment metadata/logs reflect build results.
    - Run `pnpm typecheck` and `pnpm build` after code changes.

## Recommended Order

1. Queue contract (`packages/build`) and domain status update
2. Database schema + migration
3. Server queue producer integration
4. Builder app scaffolding and worker pipeline
5. MinIO artifact handling and BuildKit integration
6. Docker Compose/env wiring
7. End-to-end verification and docs updates
