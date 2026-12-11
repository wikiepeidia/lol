#!/usr/bin/env node
/**
 * Zero-dependency local preview server for the restored 2019 Roblox Home archive.
 *   http://localhost:2019/          -> restored-2019.html
 *   http://localhost:2019/original  -> ORIGINAL.html (for side-by-side comparison)
 */

import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT) || 2019;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    let relPath = decodeURIComponent(reqUrl.pathname);

    if (relPath === "/" || relPath === "/index.html") {
      relPath = "/restored-2019.html";
    } else if (relPath === "/original") {
      relPath = "/ORIGINAL.html";
    } else if (relPath === "/archive") {
      relPath = "/archive.html";
    } else if (relPath === "/time-machine" || relPath === "/restored-pages" || relPath === "/restored-pages/") {
      relPath = "/restored-pages/index.html";
    }

    const absPath = path.resolve(ROOT, "." + relPath);
    if (!absPath.startsWith(ROOT)) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      res.end("403 Forbidden");
      return;
    }

    const data = await fs.readFile(absPath);
    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch (err) {
    res.writeHead(err?.code === "ENOENT" ? 404 : 500, { "Content-Type": "text/plain" });
    res.end(err?.code === "ENOENT" ? "404 Not Found" : "500 Internal Server Error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`\n  2017–2019 Roblox DOM Archive running locally:`);
  console.log(`  -> Restored 2019 Home:      http://localhost:${PORT}/`);
  console.log(`  -> 2017–2019 Time Machine:  http://localhost:${PORT}/time-machine`);
  console.log(`  -> Full Archive Inspector:  http://localhost:${PORT}/archive`);
  console.log(`  -> Raw ORIGINAL.html:       http://localhost:${PORT}/original`);
  console.log(`  Press Ctrl+C to stop.\n`);
});
