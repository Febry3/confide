import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://confide:confide_local_dev@localhost:5439/confide_payroll",
  },
  strict: true,
  verbose: true,
});
