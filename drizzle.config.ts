import { defineConfig } from "drizzle-kit";

import { resolveDatabasePath } from "./src/db/path";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: resolveDatabasePath() },
  strict: true,
  verbose: true,
});
