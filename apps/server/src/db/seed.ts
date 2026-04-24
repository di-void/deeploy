import { seedDatabase } from "./setup.js";

async function main() {
  await seedDatabase();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
