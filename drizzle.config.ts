import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No local env file (e.g. in CI); rely on the real environment.
}

export default defineConfig({
  schema: "./app/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Migrations need a direct connection, not the pooled one.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED! },
});
