import assert from "node:assert/strict";
import test from "node:test";

import {
  ROUTES_PATH,
  addRouteForAdminUrl,
  createRoute,
  hasRoutesArray,
} from "./caddy.js";

type HeaderMap = Record<string, string>;

function toHeaderMap(headers?: unknown): HeaderMap | undefined {
  if (!headers) {
    return undefined;
  }

  if (Array.isArray(headers)) {
    return Object.fromEntries(headers) as HeaderMap;
  }

  if (headers instanceof Headers) {
    return Object.fromEntries(headers.entries());
  }

  return Object.fromEntries(
    Object.entries(headers as Record<string, string | undefined>).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
}

function createJsonResponse(
  body: unknown,
  init?: {
    headers?: Record<string, string>;
    status?: number;
  },
) {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
}

test("generated route carries stable deployment id", () => {
  assert.deepEqual(createRoute("dep_123", "app-1", 3000), {
    "@id": "deployment-dep_123",
    match: [{ host: ["dep_123.localhost"] }],
    handle: [
      {
        handler: "reverse_proxy",
        upstreams: [{ dial: "app-1:3000" }],
      },
    ],
  });
});

test("detects when routes already exists as array", () => {
  assert.equal(hasRoutesArray({}), false);
  assert.equal(hasRoutesArray({ routes: {} }), false);
  assert.equal(hasRoutesArray({ routes: [] }), true);
});

test("initializes missing routes with array payload and If-Match header", async () => {
  const calls: Array<{
    body?: string;
    headers?: HeaderMap;
    method?: string;
    url: string;
  }> = [];

  await addRouteForAdminUrl(new URL("http://caddy:2019"), "dep_123", "app-1", 3000, async (input, init) => {
    calls.push({
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: toHeaderMap(init?.headers),
      method: init?.method,
      url: String(input),
    });

    if (calls.length === 1) {
      return createJsonResponse({}, { headers: { Etag: "\"etag-1\"" } });
    }

    return new Response(null, { status: 200 });
  });

  assert.equal(calls.length, 2);
  assert.match(calls[0]!.url, /\/config\/apps\/http\/servers\/srv0$/);
  assert.equal(calls[0]!.method, "GET");
  assert.equal(calls[1]!.method, "PUT");
  assert.match(calls[1]!.url, new RegExp(`${ROUTES_PATH}$`.replace(/\//g, "\\/")));

  assert.equal(calls[1]!.headers?.["If-Match"], "\"etag-1\"");

  assert.deepEqual(JSON.parse(calls[1]!.body ?? "null"), [
    createRoute("dep_123", "app-1", 3000),
  ]);
});

test("appends raw route when routes already exists", async () => {
  const calls: Array<{
    body?: string;
    method?: string;
  }> = [];

  await addRouteForAdminUrl(new URL("http://caddy:2019"), "dep_456", "app-2", 8080, async (_input, init) => {
    calls.push({
      body: typeof init?.body === "string" ? init.body : undefined,
      method: init?.method,
    });

    if (calls.length === 1) {
      return createJsonResponse(
        { routes: [{ "@id": "existing" }] },
        { headers: { Etag: "\"etag-2\"" } },
      );
    }

    return new Response(null, { status: 200 });
  });

  assert.equal(calls[1]!.method, "POST");
  assert.deepEqual(JSON.parse(calls[1]!.body ?? "null"), createRoute("dep_456", "app-2", 8080));
});

test("surfaces caddy mutation failure with method path and routes state", async () => {
  await assert.rejects(
    addRouteForAdminUrl(new URL("http://caddy:2019"), "dep_fail", "app-fail", 3000, async (_input, init) => {
      if (init?.method === "GET") {
        return createJsonResponse({}, { headers: { Etag: "\"etag-3\"" } });
      }

      return new Response("bad config", { status: 500 });
    }),
    /Caddy admin API error 500 on PUT \/config\/apps\/http\/servers\/srv0\/routes \(routes missing\): bad config/,
  );
});
