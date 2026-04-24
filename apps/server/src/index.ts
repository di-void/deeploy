import "dotenv/config";
import { mountRoutes } from "./app.js";
import { env } from "./env.js";

const port = env.PORT;
const host = env.HOST;

async function start() {
  const app = await mountRoutes();

  try {
    await app.listen({ port, host });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void start();
