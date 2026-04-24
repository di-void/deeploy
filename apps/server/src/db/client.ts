import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "@deeploy/db";

import { env } from "../env.js";

export const dbClient = postgres(env.DATABASE_URL, {
  max: 10,
  prepare: false,
});

export const db = drizzle(dbClient, { schema });
