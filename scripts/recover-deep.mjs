#!/usr/bin/env node
/**
 * Deep Asset Recovery for 2019 Roblox Home Archive:
 *  1. 2019 GothamSSm fonts (.woff2 / .woff) via Wayback Machine
 *  2. Authentic 2019 t0..t7.rbxcdn.com thumbnails via Wayback Machine
 *  3. Real Roblox avatar headshots via users.roblox.com + thumbnails.roblox.com (fallback when 2019 hash isn't on Wayback)
 *  4. Remaining official Roblox+ GitHub assets (icon_32x32.png, navicon.png, overwrite.js)
 *  5. Extra live images.rbxcdn.com icons & 16 archival 2019 js.rbxcdn.com bundles + jQuery 1.11.1
 *
 * Writes recovery-manifest.json so scripts/restore.mjs can wire every recovered asset locally.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ORIGINAL_HTML = path.join(ROOT, "ORIGINAL.html");
const DUMP_JSON = path.join(ROOT, "archive-dump.json");
const MANIFEST_PATH = path.join(ROOT, "assets", "recovery-manifest.json");

const FONTS_DIR = path.join(ROOT, "assets", "fonts");
const WAYBACK_THUMBS_DIR = path.join(ROOT, "assets", "thumbs", "wayback");
const AVATARS_DIR = path.join(ROOT, "assets", "thumbs", "avatars");
const IMG_DIR = path.join(ROOT, "assets", "img");
const ARCHIVE_JS_DIR = path.join(ROOT, "assets", "archive-js");
const RPLUS_DIR = path.join(ROOT, "themes", "rplus");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
};

const GOTHAM_FONTS = [
  "GothamSSm-Light.woff2",
  "GothamSSm-Light.woff",
  "GothamSSm-Book.woff2",
  "GothamSSm-Book.woff",
  "GothamSSm-Medium.woff2",
  "GothamSSm-Medium.woff",
  "GothamSSm-Bold.woff2",
  "GothamSSm-Bold.woff",
  "GothamSSm-Black.woff2",
  "GothamSSm-Black.woff",
];

const RPLUS_EXTRA_ASSETS = {
  "icon_32x32.png":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/images/icons/icon_32x32.png",
  "navicon.png":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/images/navicon.png",
  "overwrite.js":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/overwrite.js",
};

const EXTRA_RBX_IMGS = [
  ["3da410727fa2670dcb4f31316643138a.svg", "https://images.rbxcdn.com/3da410727fa2670dcb4f31316643138a.svg.gzip"],
  ["6304dfebadecbb3b338a79a6a528936c.svg", "https://images.rbxcdn.com/6304dfebadecbb3b338a79a6a528936c.svg.gzip"],
  ["c69b74f49e785df33b732273fad9dbe0.png", "https://images.rbxcdn.com/c69b74f49e785df33b732273fad9dbe0.png"],
];

const JQUERY_URLS = [
  ["jquery-1.11.1.min.js", "https://ajax.aspnetcdn.com/ajax/jQuery/jquery-1.11.1.min.js"],
  ["jquery-migrate-1.2.1.min.js", "https://ajax.aspnetcdn.com/ajax/jquery.migrate/jquery-migrate-1.2.1.min.js"],
];

async function fileNonEmpty(p) {
  try {
    return (await fs.stat(p)).size > 0;
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 12000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, headers: { ...HEADERS, ...(opts.headers || {}) }, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

async function downloadBuffer(url, timeoutMs = 15000) {
  const res = await fetchWithTimeout(url, {}, timeoutMs);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let buf = Buffer.from(await res.arrayBuffer());
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
    try {
      buf = zlib.gunzipSync(buf);
    } catch {}
  }
  return { buf, ct };
}

function detectImageExt(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return ".png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return ".gif";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return ".webp";
  return null;
}

function isFontBuffer(buf) {
  if (buf.length < 4) return false;
  const sig = buf.subarray(0, 4).toString("ascii");
  return sig === "wOF2" || sig === "wOFF" || sig === "OTTO" || (buf[0] === 0 && buf[1] === 1 && buf[2] === 0 && buf[3] === 0);
}

async function waybackLookup(originalUrl) {
  const api = `https://archive.org/wayback/available?url=${encodeURIComponent(originalUrl)}`;
  const res = await fetchWithTimeout(api, {}, 10000);
  if (!res.ok) return null;
  const data = await res.json();
  const closest = data?.archived_snapshots?.closest;
  if (!closest?.available || !closest?.url) return null;
  // Convert /web/<ts>/<url> -> /web/<ts>id_/<url> so Wayback returns raw asset bytes
  return closest.url.replace(/^http:\/\//, "https://").replace(/\/web\/(\d+)\//, "/web/$1id_/");
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const item = items[idx++];
      await fn(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, worker));
}

async function main() {
  for (const d of [FONTS_DIR, WAYBACK_THUMBS_DIR, AVATARS_DIR, IMG_DIR, ARCHIVE_JS_DIR, RPLUS_DIR]) {
    await fs.mkdir(d, { recursive: true });
  }

  let manifest = {
    recoveredAt: new Date().toISOString(),
    fonts: {},
    waybackThumbs: {},
    usernameToUserId: {},
    userAvatars: {},
    rplusAssets: {},
    extraImages: {},
    archivedJs: [],
  };
  try {
    manifest = { ...manifest, ...JSON.parse(await fs.readFile(MANIFEST_PATH, "utf8")) };
  } catch {}

  const rawHtml = await fs.readFile(ORIGINAL_HTML, "utf8");
  const dump = JSON.parse(await fs.readFile(DUMP_JSON, "utf8"));

  // 1. Recover 2019 GothamSSm fonts from Wayback Machine
  console.log("[1/5] Recovering authentic 2019 GothamSSm fonts from Wayback Machine...");
  await runPool(GOTHAM_FONTS, 3, async (fname) => {
    const dest = path.join(FONTS_DIR, fname);
    if (await fileNonEmpty(dest)) {
      manifest.fonts[fname] = `assets/fonts/${fname}`;
      console.log(`  [CACHED] ${fname}`);
      return;
    }
    const orig = `https://static.rbxcdn.com/fonts/gotham/${fname}`;
    try {
      const wbUrl = await waybackLookup(orig);
      if (!wbUrl) {
        console.log(`  [MISS]   ${fname} (not on Wayback)`);
        return;
      }
      const { buf } = await downloadBuffer(wbUrl, 20000);
      if (!isFontBuffer(buf)) {
        console.log(`  [SKIP]   ${fname} (invalid font signature)`);
        return;
      }
      await fs.writeFile(dest, buf);
      manifest.fonts[fname] = `assets/fonts/${fname}`;
      console.log(`  [OK]     ${fname} (${buf.length.toLocaleString()} bytes)`);
    } catch (e) {
      console.log(`  [WARN]   ${fname}: ${e.message}`);
    }
  });

  // 2. Recover ALL available 2019 t0..t7.rbxcdn.com thumbnails from Wayback Machine
  const tUrls = [...new Set(rawHtml.match(/https:\/\/t\d\.rbxcdn\.com\/[a-f0-9]+/gi) || [])].sort();
  console.log(`\n[2/5] Scanning ${tUrls.length} original 2019 t0..t7.rbxcdn.com thumbnails on Wayback Machine...`);
  let wbHits = 0;
  let wbMisses = 0;

  await runPool(tUrls, 5, async (u) => {
    const hash = u.split("/").pop();
    // Check if already cached under any extension
    for (const ext of [".png", ".jpg", ".webp", ".gif"]) {
      const existing = path.join(WAYBACK_THUMBS_DIR, hash + ext);
      if (await fileNonEmpty(existing)) {
        manifest.waybackThumbs[u] = `assets/thumbs/wayback/${hash}${ext}`;
        wbHits++;
        return;
      }
    }
    try {
      const wbUrl = await waybackLookup(u);
      if (!wbUrl) {
        wbMisses++;
        return;
      }
      const { buf } = await downloadBuffer(wbUrl, 18000);
      const ext = detectImageExt(buf);
      if (!ext) {
        wbMisses++;
        return;
      }
      const fname = hash + ext;
      await fs.writeFile(path.join(WAYBACK_THUMBS_DIR, fname), buf);
      manifest.waybackThumbs[u] = `assets/thumbs/wayback/${fname}`;
      wbHits++;
      console.log(`  [2019 WAYBACK HIT] ${u} -> ${fname} (${buf.length.toLocaleString()} bytes)`);
    } catch {
      wbMisses++;
    }
  });
  console.log(`  Summary: ${wbHits} recovered from 2019 Wayback, ${wbMisses} not archived.`);

  // 3. Resolve all discovered usernames -> User IDs and cache live Roblox headshots
  console.log("\n[3/5] Resolving user IDs & caching real Roblox avatar headshots...");
  const knownUids = new Set([String(dump.account.userId)]);
  manifest.usernameToUserId[dump.account.username.toLowerCase()] = String(dump.account.userId);

  for (const u of dump.allDiscoveredUsers) {
    if (u.userId) {
      knownUids.add(String(u.userId));
      manifest.usernameToUserId[u.username.toLowerCase()] = String(u.userId);
    }
  }
  for (const g of dump.unresolvedGroupUids || []) {
    if (g.userId) knownUids.add(String(g.userId));
  }

  const missingUsernames = dump.allDiscoveredUsers
    .filter((u) => !manifest.usernameToUserId[u.username.toLowerCase()])
    .map((u) => u.username);

  if (missingUsernames.length > 0) {
    try {
      const res = await fetchWithTimeout(
        "https://users.roblox.com/v1/usernames/users",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usernames: missingUsernames, excludeBannedUsers: false }),
        },
        12000
      );
      if (res.ok) {
        const json = await res.json();
        for (const row of json.data || []) {
          const uid = String(row.id);
          knownUids.add(uid);
          if (row.requestedUsername) manifest.usernameToUserId[row.requestedUsername.toLowerCase()] = uid;
          if (row.name) manifest.usernameToUserId[row.name.toLowerCase()] = uid;
        }
        console.log(`  [OK] Resolved ${(json.data || []).length}/${missingUsernames.length} chat usernames via users.roblox.com`);
      } else {
        console.log(`  [WARN] users.roblox.com returned HTTP ${res.status}`);
      }
    } catch (e) {
      console.log(`  [WARN] users.roblox.com unreachable: ${e.message}`);
    }
  }

  const uidList = [...knownUids];
  let avOk = 0;
  try {
    const thumbRes = await fetchWithTimeout(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${uidList.join(",")}&size=150x150&format=Png&isCircular=false`,
      {},
      12000
    );
    if (thumbRes.ok) {
      const thumbJson = await thumbRes.json();
      const entries = (thumbJson.data || []).filter((d) => d.state === "Completed" && d.imageUrl);
      await runPool(entries, 8, async (d) => {
        const uid = String(d.targetId);
        const dest = path.join(AVATARS_DIR, `${uid}.png`);
        if (await fileNonEmpty(dest)) {
          manifest.userAvatars[uid] = `assets/thumbs/avatars/${uid}.png`;
          avOk++;
          return;
        }
        try {
          const { buf } = await downloadBuffer(d.imageUrl, 12000);
          const ext = detectImageExt(buf);
          if (!ext) return;
          const finalPath = path.join(AVATARS_DIR, `${uid}${ext}`);
          await fs.writeFile(finalPath, buf);
          manifest.userAvatars[uid] = `assets/thumbs/avatars/${uid}${ext}`;
          avOk++;
        } catch {}
      });
      console.log(`  [OK] Cached ${avOk}/${uidList.length} real Roblox avatar headshots into assets/thumbs/avatars/`);
    } else {
      console.log(`  [WARN] thumbnails.roblox.com returned HTTP ${thumbRes.status}`);
    }
  } catch (e) {
    console.log(`  [WARN] thumbnails.roblox.com error: ${e.message}`);
  }

  // 4. Fetch remaining official Roblox+ GitHub assets & extra live images.rbxcdn.com
  console.log("\n[4/5] Caching remaining official Roblox+ GitHub assets & extra 2019 icons...");
  for (const [fname, url] of Object.entries(RPLUS_EXTRA_ASSETS)) {
    const dest = path.join(RPLUS_DIR, fname);
    if (!(await fileNonEmpty(dest))) {
      try {
        const { buf } = await downloadBuffer(url, 12000);
        await fs.writeFile(dest, buf);
        console.log(`  [OK] themes/rplus/${fname} (${buf.length.toLocaleString()} bytes)`);
      } catch (e) {
        console.log(`  [WARN] ${fname}: ${e.message}`);
      }
    } else {
      console.log(`  [CACHED] themes/rplus/${fname}`);
    }
    if (await fileNonEmpty(dest)) manifest.rplusAssets[fname] = `themes/rplus/${fname}`;
  }

  for (const [fname, url] of EXTRA_RBX_IMGS) {
    const dest = path.join(IMG_DIR, fname);
    if (!(await fileNonEmpty(dest))) {
      try {
        const { buf } = await downloadBuffer(url, 12000);
        await fs.writeFile(dest, buf);
        console.log(`  [OK] assets/img/${fname} (${buf.length.toLocaleString()} bytes)`);
      } catch (e) {
        console.log(`  [WARN] ${fname}: ${e.message}`);
      }
    } else {
      console.log(`  [CACHED] assets/img/${fname}`);
    }
    if (await fileNonEmpty(dest)) manifest.extraImages[url] = `assets/img/${fname}`;
  }

  // 5. Archive all 16 live 2019 js.rbxcdn.com bundles + jQuery 1.11.1 / Migrate 1.2.1
  const jsUrls = [...new Set(rawHtml.match(/https:\/\/js\.rbxcdn\.com\/[^\s"')<>]+/g) || [])].sort();
  console.log(`\n[5/5] Archiving ${jsUrls.length} live 2019 js.rbxcdn.com bundles + jQuery...`);
  const archived = [];
  await runPool(jsUrls, 6, async (u) => {
    const base = path.posix.basename(new URL(u).pathname).replace(/\.gzip$/, "");
    const dest = path.join(ARCHIVE_JS_DIR, base);
    if (!(await fileNonEmpty(dest))) {
      try {
        const { buf } = await downloadBuffer(u, 15000);
        await fs.writeFile(dest, buf);
      } catch (e) {
        console.log(`  [WARN] ${base}: ${e.message}`);
        return;
      }
    }
    archived.push(`assets/archive-js/${base}`);
  });
  for (const [fname, u] of JQUERY_URLS) {
    const dest = path.join(ARCHIVE_JS_DIR, fname);
    if (!(await fileNonEmpty(dest))) {
      try {
        const { buf } = await downloadBuffer(u, 12000);
        await fs.writeFile(dest, buf);
      } catch {}
    }
    if (await fileNonEmpty(dest)) archived.push(`assets/archive-js/${fname}`);
  }
  manifest.archivedJs = archived.sort();
  console.log(`  [OK] Archived ${archived.length} 2019 JS files into assets/archive-js/`);

  manifest.recoveredAt = new Date().toISOString();
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`\n[DONE] Saved recovery manifest to ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
