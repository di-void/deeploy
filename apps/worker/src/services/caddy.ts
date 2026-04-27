const CADDY_SERVER_ID = "srv0";
const ROUTES_PATH = `/config/apps/http/servers/${CADDY_SERVER_ID}/routes`;

type CaddyRoute = {
  "@id": string;
  match: Array<{ host: string[] }>;
  handle: Array<{
    handler: "reverse_proxy";
    upstreams: Array<{ dial: string }>;
  }>;
};

type CaddyServerConfig = {
  routes?: unknown;
};

type FetchLike = typeof fetch;
type HeaderMap = Record<string, string>;

function createOriginHeader(adminUrl: URL) {
  return `http://localhost:${adminUrl.port}`;
}

function createRoute(
  deploymentId: string,
  containerName: string,
  appPort: number,
): CaddyRoute {
  return {
    "@id": `deployment-${deploymentId}`,
    match: [{ host: [`${deploymentId}.localhost`] }],
    handle: [
      {
        handler: "reverse_proxy",
        upstreams: [{ dial: `${containerName}:${appPort}` }],
      },
    ],
  };
}

function createHeaders(adminUrl: URL, extraHeaders?: HeaderMap) {
  return {
    "Content-Type": "application/json",
    Origin: createOriginHeader(adminUrl),
    ...extraHeaders,
  };
}

async function readResponseText(response: Response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

async function throwCaddyError(
  response: Response,
  method: string,
  path: string,
  routesState: "missing" | "present" | "unknown",
) {
  const body = await readResponseText(response);
  throw new Error(
    `Caddy admin API error ${response.status} on ${method} ${path} (routes ${routesState}): ${body}`,
  );
}

async function getServerConfig(
  adminUrl: URL,
  fetchImpl: FetchLike,
): Promise<{ etag: string | null; server: CaddyServerConfig }> {
  const path = `/config/apps/http/servers/${CADDY_SERVER_ID}`;
  const response = await fetchImpl(`${adminUrl.origin}${path}`, {
    method: "GET",
    headers: {
      Origin: createOriginHeader(adminUrl),
    },
  });

  if (!response.ok) {
    await throwCaddyError(response, "GET", path, "unknown");
  }

  return {
    etag: response.headers.get("Etag"),
    server: (await response.json()) as CaddyServerConfig,
  };
}

function hasRoutesArray(server: CaddyServerConfig) {
  return Array.isArray(server.routes);
}

async function mutateRoutes(
  adminUrl: URL,
  fetchImpl: FetchLike,
  route: CaddyRoute,
  options: {
    etag: string | null;
    method: "PATCH" | "POST" | "PUT";
    path: string;
    routesState: "missing" | "present";
  },
) {
  const response = await fetchImpl(`${adminUrl.origin}${options.path}`, {
    method: options.method,
    headers: createHeaders(adminUrl, options.etag ? { "If-Match": options.etag } : undefined),
    body: JSON.stringify(options.method === "POST" ? route : [route]),
  });

  if (!response.ok) {
    await throwCaddyError(
      response,
      options.method,
      options.path,
      options.routesState,
    );
  }
}

export async function addRoute(
  deploymentId: string,
  containerName: string,
  appPort: number,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const { env } = await import("../env.js");
  await addRouteForAdminUrl(
    new URL(env.CADDY_ADMIN_URL),
    deploymentId,
    containerName,
    appPort,
    fetchImpl,
  );
}

export async function addRouteForAdminUrl(
  adminUrl: URL,
  deploymentId: string,
  containerName: string,
  appPort: number,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const route = createRoute(deploymentId, containerName, appPort);
  const { etag, server } = await getServerConfig(adminUrl, fetchImpl);

  if (hasRoutesArray(server)) {
    await mutateRoutes(adminUrl, fetchImpl, route, {
      etag,
      method: "POST",
      path: ROUTES_PATH,
      routesState: "present",
    });
    return;
  }

  await mutateRoutes(adminUrl, fetchImpl, route, {
    etag,
    method: "PUT",
    path: ROUTES_PATH,
    routesState: "missing",
  });
}

export {
  CADDY_SERVER_ID,
  ROUTES_PATH,
  createOriginHeader,
  createRoute,
  hasRoutesArray,
};
