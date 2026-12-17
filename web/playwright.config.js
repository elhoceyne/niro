import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:5174";

function resolveChromiumExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH && fs.existsSync(process.env.PLAYWRIGHT_EXECUTABLE_PATH)) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  const candidates = [
    path.join(
      os.homedir(),
      "Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
    ),
    path.join(
      os.homedir(),
      "Library/Caches/ms-playwright/chromium-1208/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
    ),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const executablePath = resolveChromiumExecutable();
const slowMo = Math.max(0, Number(process.env.PLAYWRIGHT_SLOW_MO || 0) || 0);
const launchOptions = {
  ...(executablePath ? { executablePath } : {}),
  ...(slowMo > 0 ? { slowMo } : {}),
};

export default defineConfig({
  testDir: "./e2e",
  testIgnore: [
    ...(process.env.PLAYWRIGHT_WALKTHROUGH === "1" ? [] : ["**/walkthrough/**"]),
    ...(process.env.PLAYWRIGHT_FLOWS === "1" ? [] : ["**/flows/**"]),
  ],
  timeout: slowMo > 0 ? 300_000 : 60_000,
  expect: {
    timeout: slowMo > 0 ? 30_000 : 15_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: slowMo > 0 ? 30_000 : 15_000,
    navigationTimeout: 30_000,
    launchOptions: Object.keys(launchOptions).length ? launchOptions : undefined,
  },
  projects: [
    {
      name: "chromium-desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
});
