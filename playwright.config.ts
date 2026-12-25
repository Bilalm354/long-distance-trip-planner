import { defineConfig, devices } from "@playwright/test";

const PORT = 3123;

/** Runs against a production build: `npm run build` first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    port: PORT,
    // Never spend live searches or touch real data, whatever .env.local holds.
    env: { SERPAPI_API_KEY: "", DUFFEL_ACCESS_TOKEN: "", DATABASE_URL: "" },
  },
});
