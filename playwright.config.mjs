import fs from "node:fs";
import { defineConfig } from "@playwright/test";

function detectChannel() {
  if (fs.existsSync("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe") ||
      fs.existsSync("C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe")) {
    return "chrome";
  }
  if (fs.existsSync("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe") ||
      fs.existsSync("C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe")) {
    return "msedge";
  }
  return undefined;
}

const PORT = 2099;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.mjs",
  timeout: 30_000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: detectChannel(),
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "node scripts/serve.mjs",
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
