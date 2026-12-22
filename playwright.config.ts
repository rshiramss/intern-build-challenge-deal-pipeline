import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

/** Runs the production build against its own throwaway database, which it erases. */
export default defineConfig({
  testDir: "tests/e2e",
  // Tests share one database, so they run in order.
  workers: 1,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `pnpm db:migrate && pnpm db:reset && pnpm exec next start -p ${PORT}`,
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "pglite:.pglite-e2e" },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
