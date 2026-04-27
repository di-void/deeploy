import { env } from "../env.js";

export async function addRoute(
  deploymentId: string,
  containerName: string,
  appPort: number,
): Promise<void> {
  const route = {
    match: [{ host: [`${deploymentId}.localhost`] }],
    handle: [
      {
        handler: "reverse_proxy",
        upstreams: [{ dial: `${containerName}:${appPort}` }],
      },
    ],
  };

  const adminUrl = new URL(env.CADDY_ADMIN_URL);

  const response = await fetch(
    `${env.CADDY_ADMIN_URL}/config/apps/http/servers/srv0/routes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Caddy admin API requires an Origin header matching its listen address.
        // Node fetch doesn't set one, so we provide it explicitly.
        "Origin": `http://localhost:${adminUrl.port}`,
      },
      body: JSON.stringify(route),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Caddy admin API error ${response.status}: ${body}`,
    );
  }
}
