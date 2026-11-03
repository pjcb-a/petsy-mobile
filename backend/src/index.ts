import { createApp } from "./app.js";
import { readConfig } from "./infrastructure/config.js";
import { createPool } from "./infrastructure/db.js";

const config = readConfig();
const pool = createPool(config.databaseUrl);
const app = createApp({ config, pool });

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log(`Petsy API listening on port ${config.port}`);
});

async function shutdown() {
  server.close();
  await pool.end();
}

process.once("SIGINT", () => { void shutdown(); });
process.once("SIGTERM", () => { void shutdown(); });
