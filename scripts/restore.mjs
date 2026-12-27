#!/usr/bin/env node
/**
 * 2019 Roblox Home DOM Restorer, Theme Extractor & Forensic Archive Dumper (Node.js / npm)
 * Reads ORIGINAL.html (read-only) and produces:
 *   - restored-2019.html            (Clean 2019 Roblox DOM + interactive offline UI)
 *   - archive-dump.json             (Complete machine-readable forensic dump of all visible & hidden data)
 *   - ARCHIVE-DUMP.md               (Human-readable Markdown dump of all chats, friends, games & metadata)
 *   - themes/obc-theme-v2.css       (Extracted hidden Roblox+ OBC Theme V2 + local bg)
 *   - themes/easter-theme-v2.css    (Extracted hidden Roblox+ Easter Theme V2 + real 2019 assets)
 *   - themes/darkblox-theme.css     (Extracted hidden Roblox+ Darkblox Theme)
 *   - assets/css/*.css              (Cached live 2019 static.rbxcdn.com CSS bundles, localized)
 *   - assets/img/*                  (Cached live 2019 images.rbxcdn.com sprites, icons & banners)
 */

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import * as cheerio from "cheerio";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const ORIGINAL_HTML = path.join(ROOT, "ORIGINAL.html");
const OUTPUT_HTML = path.join(ROOT, "restored-2019.html");
const OUTPUT_DUMP_JSON = path.join(ROOT, "archive-dump.json");
const OUTPUT_DUMP_MD = path.join(ROOT, "ARCHIVE-DUMP.md");
const RECOVERY_MANIFEST = path.join(ROOT, "assets", "recovery-manifest.json");
const RECON_MANIFEST = path.join(ROOT, "assets", "thumbs", "reconstructed", "manifest.json");
const DEEP_FORENSICS = path.join(ROOT, "assets", "deep-forensics-2017-2019.json");
const MEDIA_EXTRAS = path.join(ROOT, "assets", "roblox-media-extras.json");

async function loadRecoveryManifest() {
  let base = { fonts: {}, waybackThumbs: {}, usernameToUserId: {}, userAvatars: {}, placeIcons: {}, rplusAssets: {}, extraImages: {}, archivedJs: [], reconGameIcons: {}, deepForensics: null, mediaExtras: null };
  try {
    base = { ...base, ...JSON.parse(await fs.readFile(RECOVERY_MANIFEST, "utf8")) };
  } catch {}
  try {
    const rm = JSON.parse(await fs.readFile(RECON_MANIFEST, "utf8"));
    base.reconGameIcons = rm.gameIcons || {};
  } catch {}
  try {
    base.deepForensics = JSON.parse(await fs.readFile(DEEP_FORENSICS, "utf8"));
  } catch {}
  try {
    base.mediaExtras = JSON.parse(await fs.readFile(MEDIA_EXTRAS, "utf8"));
  } catch {}
  return base;
}

const ASSETS_CSS_DIR = path.join(ROOT, "assets", "css");
const ASSETS_IMG_DIR = path.join(ROOT, "assets", "img");
const THEMES_DIR = path.join(ROOT, "themes");
const THEMES_OBC_DIR = path.join(THEMES_DIR, "obc");
const THEMES_EASTER_DIR = path.join(THEMES_DIR, "easter");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
};

const LIVE_CSS_BUNDLES = [
  [
    "base-gotham.css",
    "https://static.rbxcdn.com/css/2d7bf21a7a66f8b62b32f85bf4aa38f250e96ce32ce12a3a44b2f98606927115.css/fetch",
  ],
  [
    "leanbase.css",
    "https://static.rbxcdn.com/css/leanbase___ff133b52109316f487f16c98b4019475_m.css/fetch",
  ],
  [
    "page-home.css",
    "https://static.rbxcdn.com/css/page___704adc5c9d31b3ee03c269656b96f1fc_m.css/fetch",
  ],
];

const EASTER_ASSETS = {
  "EasterBackground.png":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/images/themes/easter/EasterBackground.png",
  "EasterBar.png":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/images/themes/easter/EasterBar.png",
  "EasterIcons.svg":
    "https://raw.githubusercontent.com/roblox-plus/extension/46d2704f1f/RobloxPlus.GoogleChrome/V2/images/themes/easter/EasterIcons.svg",
};

const OBC_BG_URL = "https://images.rbxcdn.com/7b740ce2fe1bb189612252b3b93c5b83.jpg";
const FAVICON_URL = "https://images.rbxcdn.com/23421382939a9f4ae8bbe60dbe2a3e7e.ico.gzip";

const AVATAR_PALETTES = [
  ["#00a2ff", "#0074bd", "#e6f6ff"],
  ["#02b757", "#017a3a", "#e6fff1"],
  ["#f68802", "#c46200", "#fff4e6"],
  ["#a359ff", "#6e2cc4", "#f4ebff"],
  ["#e2231a", "#a3140d", "#ffebeb"],
  ["#00b3b3", "#007a7a", "#e6ffff"],
  ["#e85aad", "#b03279", "#ffebf7"],
  ["#5c6bc0", "#3949ab", "#eef0ff"],
];

function cleanSpaces(str) {
  return String(str || "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fileNonEmpty(p) {
  try {
    const st = await fs.stat(p);
    return st.size > 0;
  } catch {
    return false;
  }
}

async function ensureDirs() {
  for (const d of [ASSETS_CSS_DIR, ASSETS_IMG_DIR, THEMES_DIR, THEMES_OBC_DIR, THEMES_EASTER_DIR]) {
    await fs.mkdir(d, { recursive: true });
  }
}

function safeFilenameForUrl(urlStr, contentType = "") {
  const parsed = new URL(urlStr);
  let base = path.posix.basename(parsed.pathname.replace(/\/+$/, ""));
  if (base.endsWith(".gzip")) base = base.slice(0, -5);
  base = base.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!base || !base.includes(".")) {
    let ext = ".png";
    const ct = contentType.toLowerCase();
    if (ct.includes("svg")) ext = ".svg";
    else if (ct.includes("gif")) ext = ".gif";
    else if (ct.includes("jpeg") || ct.includes("jpg")) ext = ".jpg";
    else if (ct.includes("icon") || ct.includes("ico")) ext = ".ico";
    const h = crypto.createHash("md5").update(urlStr).digest("hex").slice(0, 12);
    base = `${base || h}${ext}`;
  }
  return base;
}

async function downloadBytes(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let buf = Buffer.from(await res.arrayBuffer());
    const ct = res.headers.get("content-type") || "";
    if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
      try {
        buf = zlib.gunzipSync(buf);
      } catch {}
    }
    return { buf, ct };
  } finally {
    clearTimeout(timer);
  }
}

async function downloadToFile(url, dest) {
  if (await fileNonEmpty(dest)) return true;
  try {
    const { buf } = await downloadBytes(url);
    await fs.writeFile(dest, buf);
    return true;
  } catch (err) {
    console.warn(`  [WARN] Failed to fetch ${url}: ${err.message}`);
    return false;
  }
}

async function downloadAssetPool(urls) {
  const unique = [...new Set(urls)].sort();
  const map = new Map();
  const concurrency = 10;
  let idx = 0;

  async function worker() {
    while (idx < unique.length) {
      const u = unique[idx++];
      const guessed = safeFilenameForUrl(u);
      const guessedPath = path.join(ASSETS_IMG_DIR, guessed);
      if (guessed.includes(".") && (await fileNonEmpty(guessedPath))) {
        map.set(u, guessed);
        continue;
      }
      try {
        const { buf, ct } = await downloadBytes(u, 10000);
        const fname = safeFilenameForUrl(u, ct);
        await fs.writeFile(path.join(ASSETS_IMG_DIR, fname), buf);
        map.set(u, fname);
      } catch {
        // Leave unmapped if unreachable
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length || 1) }, worker));
  return map;
}

async function fetchAndLocalizeCss(manifest) {
  console.log("[1/6] Preparing 2019 CSS bundles...");
  const rawCssMap = new Map();
  const assetUrls = [];

  for (const [filename, url] of LIVE_CSS_BUNDLES) {
    const dest = path.join(ASSETS_CSS_DIR, filename);
    if (await fileNonEmpty(dest)) {
      const existing = await fs.readFile(dest, "utf8");
      rawCssMap.set(filename, existing);
      console.log(`  [CACHED] ${filename} (${existing.length.toLocaleString()} bytes)`);
      continue;
    }
    try {
      const { buf } = await downloadBytes(url, 15000);
      const text = buf.toString("utf8");
      rawCssMap.set(filename, text);
      console.log(`  [OK] ${filename} (${text.length.toLocaleString()} bytes)`);
    } catch (err) {
      console.warn(`  [ERR] Could not fetch ${url}: ${err.message}`);
      rawCssMap.set(filename, "");
    }
  }

  const urlRegex = /url\((["']?)([^"')]+)\1\)/g;
  const refMap = new Map();
  for (const cssText of rawCssMap.values()) {
    for (const m of cssText.matchAll(urlRegex)) {
      const ref = m[2].trim();
      if (ref.startsWith("data:") || ref.startsWith("#") || ref.startsWith("/fonts/") || ref.startsWith("../img/") || ref.startsWith("../fonts/")) {
        continue;
      }
      if (ref.startsWith("https://images.rbxcdn.com/") || ref.startsWith("http://images.rbxcdn.com/")) {
        const full = ref.replace(/^http:\/\//, "https://");
        refMap.set(ref, full);
        assetUrls.push(full);
      } else if (ref.startsWith("/images/")) {
        const full = `https://static.rbxcdn.com${ref}`;
        refMap.set(ref, full);
        assetUrls.push(full);
      }
    }
  }

  let downloaded = new Map();
  if (assetUrls.length > 0) {
    console.log(`[2/6] Caching ${new Set(assetUrls).size} 2019 sprite/image assets locally...`);
    downloaded = await downloadAssetPool(assetUrls);
    console.log(`  [OK] Cached ${downloaded.size}/${new Set(assetUrls).size} CSS assets into assets/img/`);
  } else {
    console.log("[2/6] All CSS sprite/image assets already localized in assets/img/");
  }

  // Rewrite CSS image & recovered GothamSSm font URLs to local relative paths
  let fontRewrites = 0;
  for (const [filename, cssText] of rawCssMap.entries()) {
    const localized = cssText.replace(urlRegex, (fullMatch, _q, rawRef) => {
      const ref = rawRef.trim();
      if (ref.startsWith("/fonts/gotham/")) {
        const fontFile = ref.replace("/fonts/gotham/", "");
        if (manifest.fonts?.[fontFile]) {
          fontRewrites++;
          return `url('../fonts/${fontFile}')`;
        }
      }
      const full = refMap.get(ref);
      if (full && downloaded.has(full)) {
        return `url('../img/${downloaded.get(full)}')`;
      }
      return fullMatch;
    });
    if (localized !== cssText) {
      await fs.writeFile(path.join(ASSETS_CSS_DIR, filename), localized, "utf8");
    }
  }
  if (fontRewrites > 0) {
    console.log(`  [OK] Wired ${fontRewrites} authentic 2019 GothamSSm @font-face URLs in CSS`);
  }
}

async function fetchThemeAssets() {
  console.log("[3/6] Checking 2019 Roblox+ theme assets (OBC V2 & Easter V2)...");
  const okObc = await downloadToFile(OBC_BG_URL, path.join(THEMES_OBC_DIR, "obc-bg.jpg"));
  console.log(`  [${okObc ? "OK" : "WARN"}] themes/obc/obc-bg.jpg`);
  for (const [name, url] of Object.entries(EASTER_ASSETS)) {
    const ok = await downloadToFile(url, path.join(THEMES_EASTER_DIR, name));
    console.log(`  [${ok ? "OK" : "WARN"}] themes/easter/${name}`);
  }
  const okFav = await downloadToFile(FAVICON_URL, path.join(ASSETS_IMG_DIR, "favicon.ico"));
  console.log(`  [${okFav ? "OK" : "WARN"}] assets/img/favicon.ico`);
}

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function svgDataUri(svg) {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function hashInt(str) {
  return parseInt(crypto.createHash("md5").update(str).digest("hex").slice(0, 8), 16);
}

function makeAvatarSvg(username) {
  const clean = (username || "Robloxian").trim();
  const [c1, c2, bg] = AVATAR_PALETTES[hashInt(clean) % AVATAR_PALETTES.length];
  let initials = clean
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  if (!initials) initials = clean.slice(0, 2).toUpperCase() || "R";

  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110" width="110" height="110">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="110" height="110" fill="${bg}"/>
  <circle cx="55" cy="40" r="20" fill="url(#g)"/>
  <path d="M22 104 C22 76, 36 66, 55 66 C74 66, 88 76, 88 104 Z" fill="url(#g)"/>
  <text x="55" y="47" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#ffffff">${escapeXml(initials)}</text>
</svg>`);
}

function makeGameTileSvg(title) {
  const clean = (title || "Roblox Experience").trim();
  const [c1, c2] = AVATAR_PALETTES[hashInt(clean) % AVATAR_PALETTES.length];
  const words = clean.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur.length + w.length + 1 <= 15) {
      cur = `${cur} ${w}`.trim();
    } else {
      if (cur) lines.push(cur);
      cur = w.slice(0, 15);
    }
    if (lines.length === 3) break;
  }
  if (cur && lines.length < 3) lines.push(cur);
  if (lines.length === 0) lines.push("2019 Game");

  const startY = 78 - (lines.length - 1) * 10;
  const textSvg = lines
    .map(
      (line, i) =>
        `<text x="75" y="${startY + i * 20}" text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="14" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`
    )
    .join("");

  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" width="150" height="150">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <pattern id="studs" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="5" fill="#ffffff" fill-opacity="0.11"/>
    </pattern>
  </defs>
  <rect width="150" height="150" fill="url(#bg)"/>
  <rect width="150" height="150" fill="url(#studs)"/>
  <rect x="10" y="10" width="130" height="130" rx="8" fill="#000000" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.22"/>
  <rect x="53" y="20" width="44" height="16" rx="8" fill="#ffffff" fill-opacity="0.22"/>
  <text x="75" y="32" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#ffffff">2019</text>
  ${textSvg}
</svg>`);
}

/**
 * Forensically excavate EVERY visible & hidden piece of data from raw ORIGINAL.html
 * before any DOM cleanup happens.
 */
function buildForensicDump(rawHtml, $, manifest) {
  const lineCount = rawHtml.split(/\r?\n/).length;
  const userMeta = $('meta[name="user-data"]');
  const localeMeta = $('meta[name="locale-data"]');
  const deviceMeta = $('meta[name="device-meta"]');

  // Extract inline script telemetry / targeting / EnvironmentUrls
  let adAge = null;
  let adGender = null;
  let includedPlaceIds = [];
  let pubadsBuild = null;
  let regionHint = null;
  const environmentUrls = {};

  const pubadsMatch = rawHtml.match(/pubads_impl_(\d+)\.js/);
  if (pubadsMatch) pubadsBuild = pubadsMatch[1];
  const vnMatch = rawHtml.match(/adservice\.google\.([a-z.]+)\//i);
  if (vnMatch) regionHint = `adservice.google.${vnMatch[1]}`;

  $("script").each((_, el) => {
    const t = $(el).text() || "";
    const ageM = t.match(/customTargeting\.userAge\s*=\s*"([^"]+)"/);
    if (ageM) adAge = ageM[1];
    const genM = t.match(/customTargeting\.userGender\s*=\s*"([^"]+)"/);
    if (genM) adGender = genM[1];
    const incM = t.match(/videoPreRollDFP\.includedPlaceIds\s*=\s*"([^"]+)"/);
    if (incM) {
      includedPlaceIds = incM[1]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const envM = t.match(/Roblox\.EnvironmentUrls\s*=\s*\{([^}]+)\}/);
    if (envM) {
      for (const pair of envM[1].matchAll(/(\w+)\s*:\s*"([^"]+)"/g)) {
        environmentUrls[pair[1]] = pair[2];
      }
    }
  });

  // 1. Friends list (#people-list-container)
  const friendsList = [];
  const uidToName = new Map();
  const nameToUid = new Map();

  // Seed with any User IDs resolved during deep recovery
  for (const [unameLower, uid] of Object.entries(manifest.usernameToUserId || {})) {
    nameToUid.set(unameLower, String(uid));
  }

  $("#people-list-container li.friend").each((_, el) => {
    const $li = $(el);
    const id = ($li.attr("id") || "").replace("people-", "");
    const username = cleanSpaces($li.find(".friend-name").text());
    const profileUrl = $li.find("a.friend-link").attr("href") || "";
    const statusTitle = $li.find(".friend-status").attr("title") || "";
    const avatarUrl = $li.find("img").attr("src") || "";
    if (id && username) {
      uidToName.set(id, username);
      nameToUid.set(username.toLowerCase(), id);
    }
    friendsList.push({
      userId: id,
      username,
      profileUrl,
      presenceHint: statusTitle,
      originalAvatarUrl: avatarUrl,
    });
  });

  // 2. All Home game cards across all 4 sections
  const gameSections = [];
  const uniqueGames = new Map();
  $("ul.game-cards").each((_, ul) => {
    const $ul = $(ul);
    const $sec = $ul.closest(".places-list").length ? $ul.closest(".places-list") : $ul.parent();
    const sectionName = cleanSpaces($sec.find("h2, h3").first().text()) || "Unknown";
    const cards = [];
    $ul.find("li.game-card").each((idx, c) => {
      const $c = $(c);
      const title = cleanSpaces($c.find(".game-card-name").text() || $c.find("img").attr("alt"));
      const vote = cleanSpaces($c.find(".vote-percentage-label").text());
      const playing = cleanSpaces($c.find(".playing-counts-label").text());
      const thumbUrl = $c.find("img.game-card-thumb").attr("src") || "";
      const cardObj = {
        index: idx + 1,
        section: sectionName,
        title,
        votePercentage: vote,
        playingCount: playing,
        originalThumbUrl: thumbUrl,
      };
      cards.push(cardObj);
      if (!uniqueGames.has(title)) {
        uniqueGames.set(title, {
          title,
          sections: [sectionName],
          votePercentage: vote,
          playingCount: playing,
          originalThumbUrl: thumbUrl,
        });
      } else {
        const prev = uniqueGames.get(title);
        if (!prev.sections.includes(sectionName)) prev.sections.push(sectionName);
      }
    });
    gameSections.push({ section: sectionName, count: cards.length, games: cards });
  });

  // 3. All Chat conversations (#chat-friends) — visible AND hidden spans, group UIDs, links
  const chats = [];
  const hiddenLinks = new Map();

  $("#chat-friends > li").each((idx, el) => {
    const $li = $(el);
    const cls = $li.attr("class") || "";
    const convMatch = cls.match(/chat-friend-(\d+)/);
    const conversationId = convMatch ? convMatch[1] : "";
    const $name = $li.find(".chat-friend-name").first();
    const title = cleanSpaces($name.text());
    const unread = $name.hasClass("unread");
    const timestamp = cleanSpaces($li.find(".chat-brief-timestamp").first().text());

    const avatarEntries = [];
    $li.find(".chat-friend-avatar img").each((_, im) => {
      const src = $(im).attr("src") || "";
      const uid = $(im).attr("title") || "";
      if (src || uid) {
        avatarEntries.push({
          userId: uid || null,
          resolvedUsername: uid ? uidToName.get(uid) || null : null,
          originalAvatarUrl: src,
        });
      }
    });

    const isGroup = $li.find(".avatar-group").length > 0 || title.includes(",");
    const members = isGroup
      ? title
          .split(",")
          .map((s) => cleanSpaces(s))
          .filter(Boolean)
      : [title];

    const visibleMessages = [];
    const hiddenMessages = [];
    const extractedUrls = [];

    $li.find(".chat-friend-message span").each((_, sp) => {
      const text = cleanSpaces($(sp).text());
      if (!text) return;
      const isHidden = $(sp).hasClass("ng-hide");
      if (isHidden) hiddenMessages.push(text);
      else visibleMessages.push(text);
      for (const m of text.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
        extractedUrls.push(m[0]);
      }
    });

    const uniqueUrls = [...new Set(extractedUrls)];
    for (const u of uniqueUrls) {
      const placeM = u.match(/\/games\/(\d+)/);
      const vipM = u.match(/privateServerLinkCode=([^&\s]+)/);
      if (!hiddenLinks.has(u)) {
        hiddenLinks.set(u, {
          url: u,
          placeId: placeM ? placeM[1] : null,
          privateServerLinkCode: vipM ? vipM[1] : null,
          source: "chat",
          occurrences: 1,
          conversations: [title],
        });
      } else {
        const entry = hiddenLinks.get(u);
        entry.occurrences++;
        entry.conversations.push(title);
      }
    }

    chats.push({
      index: idx + 1,
      conversationId,
      type: isGroup ? "group" : "direct",
      title,
      members,
      unread,
      timestamp,
      preview: visibleMessages[0] || hiddenMessages[0] || "",
      visibleMessages,
      hiddenMessages,
      extractedUrls: uniqueUrls,
      avatars: avatarEntries,
    });
  });

  // Deduce shared group member UIDs (e.g., 298439189 appears in both groups -> infinituscafe)
  const groupChats = chats.filter((c) => c.type === "group");
  if (groupChats.length >= 2) {
    const uidSets = groupChats.map((g) => new Set(g.avatars.map((a) => a.userId).filter(Boolean)));
    const memberSets = groupChats.map((g) => new Set(g.members));
    const sharedUids = [...uidSets[0]].filter((u) => uidSets.every((s) => s.has(u)));
    const sharedMembers = [...memberSets[0]].filter((m) => memberSets.every((s) => s.has(m)));
    if (sharedUids.length === 1 && sharedMembers.length === 1 && !uidToName.has(sharedUids[0])) {
      uidToName.set(sharedUids[0], sharedMembers[0]);
      nameToUid.set(sharedMembers[0].toLowerCase(), sharedUids[0]);
    }
  }
  // Re-resolve group avatar entries now that shared UIDs are inferred
  for (const ch of chats) {
    for (const av of ch.avatars) {
      if (av.userId && !av.resolvedUsername && uidToName.has(av.userId)) {
        av.resolvedUsername = uidToName.get(av.userId);
      }
    }
  }

  // 4. Master directory of all discovered users across Home Friends + Chat DMs + Group Chats
  const usersMap = new Map();
  const upsertUser = (username, patch) => {
    if (!username) return;
    const key = username.toLowerCase();
    const prev = usersMap.get(key) || {
      username,
      userId: nameToUid.get(key) || null,
      sources: [],
      originalAvatarUrl: null,
      lastChatTimestamp: null,
      lastChatPreview: null,
    };
    if (patch.userId && !prev.userId) prev.userId = patch.userId;
    if (patch.source && !prev.sources.includes(patch.source)) prev.sources.push(patch.source);
    if (patch.originalAvatarUrl && !prev.originalAvatarUrl) prev.originalAvatarUrl = patch.originalAvatarUrl;
    if (patch.lastChatTimestamp && !prev.lastChatTimestamp) prev.lastChatTimestamp = patch.lastChatTimestamp;
    if (patch.lastChatPreview && !prev.lastChatPreview) prev.lastChatPreview = patch.lastChatPreview;
    usersMap.set(key, prev);
  };

  for (const f of friendsList) {
    upsertUser(f.username, {
      userId: f.userId,
      source: "home-friends-row",
      originalAvatarUrl: f.originalAvatarUrl,
    });
  }
  for (const ch of chats) {
    if (ch.type === "direct") {
      upsertUser(ch.title, {
        source: "chat-dm",
        originalAvatarUrl: ch.avatars[0]?.originalAvatarUrl || null,
        lastChatTimestamp: ch.timestamp,
        lastChatPreview: ch.preview,
      });
    } else {
      for (const m of ch.members) {
        upsertUser(m, {
          source: "chat-group",
          lastChatTimestamp: ch.timestamp,
        });
      }
    }
  }

  // Resolve any UID -> username from nameToUid for all discovered users
  for (const u of usersMap.values()) {
    if (u.userId && !uidToName.has(u.userId)) {
      uidToName.set(u.userId, u.username);
    }
  }
  for (const ch of chats) {
    for (const av of ch.avatars) {
      if (av.userId && !av.resolvedUsername && uidToName.has(av.userId)) {
        av.resolvedUsername = uidToName.get(av.userId);
      }
    }
  }

  // Collect unresolved hidden UIDs from group avatar titles
  const unresolvedGroupUids = [];
  for (const ch of groupChats) {
    for (const av of ch.avatars) {
      if (av.userId && !uidToName.has(av.userId)) {
        unresolvedGroupUids.push({
          userId: av.userId,
          foundInGroup: ch.title,
          possibleUsernames: ch.members.filter((m) => !nameToUid.has(m.toLowerCase())),
          originalAvatarUrl: av.originalAvatarUrl,
        });
      }
    }
  }

  // 5. Hidden Place IDs (from chats + VideoPreRollDFP)
  const hiddenPlaceIds = [];
  for (const entry of hiddenLinks.values()) {
    if (entry.placeId) {
      hiddenPlaceIds.push({
        placeId: entry.placeId,
        source: entry.privateServerLinkCode ? "chat-vip-server-link" : "chat-broadcast-link",
        url: entry.url,
        privateServerLinkCode: entry.privateServerLinkCode,
        occurrences: entry.occurrences,
      });
    }
  }
  for (const pid of includedPlaceIds) {
    hiddenPlaceIds.push({
      placeId: pid,
      source: "VideoPreRollDFP.includedPlaceIds",
      url: `https://www.roblox.com/games/${pid}`,
      privateServerLinkCode: null,
      occurrences: 1,
    });
  }

  // 6. Sponsored events & hidden 2019 modals
  const sponsoredEvents = [];
  $(".rbx-nav-sponsor a").each((_, a) => {
    sponsoredEvents.push({
      title: $(a).attr("title") || "",
      href: $(a).attr("href") || "",
      originalImageUrl: $(a).find("img").attr("src") || "",
    });
  });

  const hiddenOverlays = [
    "#PlaceLauncherStatusPanel",
    "#ProtocolHandlerClickAlwaysAllowed",
    "#videoPrerollPanel",
    "#InstallationInstructions",
    "#notification-stream",
    "#rplus-quickinfo",
  ]
    .map((sel) => {
      const $el = $(sel);
      if (!$el.length) return null;
      return {
        selector: sel,
        textPreview: cleanSpaces($el.text()).slice(0, 220),
      };
    })
    .filter(Boolean);

  const dump = {
    generatedAt: new Date().toISOString(),
    snapshotMeta: {
      sourceFile: "ORIGINAL.html",
      bytes: Buffer.byteLength(rawHtml, "utf8"),
      lines: lineCount,
      serverMachineId: $("head").attr("data-machine-id") || null,
      estimatedSnapshotDate: pubadsBuild
        ? `~${pubadsBuild.slice(0, 4)}-${pubadsBuild.slice(4, 6)}-${pubadsBuild.slice(6, 8)} (from pubads_impl_${pubadsBuild}.js & latest chat Mar 26)`
        : "Late March 2019",
      regionHint,
      deviceType: deviceMeta.attr("data-device-type") || "computer",
      locale: localeMeta.attr("data-language-code") || "en_us",
    },
    account: {
      username: userMeta.attr("data-name") || "wikiepeidia",
      userId: userMeta.attr("data-userid") || "186311650",
      isUnder13: userMeta.attr("data-isunder13") === "true",
      ageBracketLabel: cleanSpaces($(".age-bracket-label").text()),
      adTargetingAge: adAge,
      adTargetingGender: adGender,
      membershipClass: $(".home-header-content").hasClass("non-bc") ? "Non-BC (Free)" : "BC",
      robuxBalance: cleanSpaces($("#nav-robux-amount").text()),
      unreadMessagesCount: Number($("#nav-message").attr("data-count") || 0),
      friendRequestsCount: Number($("#nav-friends").attr("data-count") || 0),
      totalFriendsShown: cleanSpaces($(".friends-count").text()).replace(/[()]/g, ""),
      unreadChatConversations: Number(cleanSpaces($("#chat-header .notification-red").text()) || 0),
      originalAvatarUrl: $("#home-avatar-thumb").attr("src") || "",
    },
    stats: {
      visibleHomeFriends: friendsList.length,
      totalUniqueDiscoveredUsers: usersMap.size,
      totalChatConversations: chats.length,
      unreadChats: chats.filter((c) => c.unread).length,
      groupChats: groupChats.length,
      directChats: chats.filter((c) => c.type === "direct").length,
      march5BroadcastChats: chats.filter((c) => c.extractedUrls.some((u) => u.includes("2805203007"))).length,
      totalGameCards: gameSections.reduce((acc, s) => acc + s.count, 0),
      uniqueHomeGames: uniqueGames.size,
      hiddenPlaceIdsFound: hiddenPlaceIds.length,
      environmentUrlsCount: Object.keys(environmentUrls).length,
      deepForensicsRobloxEntries: manifest.deepForensics?.sourcesScanned?.totalRobloxActivityEntries || 0,
      deepForensicsPlacesFound: manifest.deepForensics?.discoveredPlaces?.length || 0,
      deepForensicsLibrariesFound: manifest.deepForensics?.discoveredLibraryAssets?.length || 0,
      deepForensicsGroupsFound: manifest.deepForensics?.discoveredGroups?.length || 0,
      deepForensicsPersistentFriends: manifest.deepForensics?.crossEraFriends?.persistent2017To2019Count || 0,
      deepForensicsAudioFiles: manifest.deepForensics?.robloxAudioArchive?.totalFiles || 0,
      mediaExtrasYoutubeVideos: manifest.mediaExtras?.summary?.youtubeVideosTotal || 0,
      mediaExtrasArchiveMirrors: manifest.mediaExtras?.summary?.youtubeWithAnyArchiveMirror || 0,
      mediaExtrasTwitchHighlights: manifest.mediaExtras?.summary?.twitchHighlightsTotal || 0,
      mediaExtrasIaItems: manifest.mediaExtras?.summary?.internetArchiveItemsTotal || 0,
      creatorPlacesCount: manifest.mediaExtras?.summary?.wikiepeidiaPlacesTotal || 0,
      creatorThumbnailsCount: manifest.mediaExtras?.summary?.wikiepeidiaThumbnailsTotal || 0,
      creatorAudioUploadsCount: manifest.mediaExtras?.summary?.wikiepeidiaAudioUploadsTotal || 0,
      openaiCleanConversations: manifest.mediaExtras?.summary?.openaiCleanConversationsTotal || 0,
      openaiPre2022AudioIds:
        (manifest.mediaExtras?.summary?.openaiPre2022CommunityAudioIdsTotal || 0) +
        (manifest.mediaExtras?.summary?.openaiPre2022OfficialAudioIdsTotal || 0),
    },
    friendsList,
    allDiscoveredUsers: [...usersMap.values()].sort((a, b) => a.username.localeCompare(b.username)),
    unresolvedGroupUids,
    gameSections,
    uniqueHomeGames: [...uniqueGames.values()],
    hiddenPlaceIds,
    chats,
    sponsoredEvents,
    hiddenOverlays,
    extensionArtifacts: {
      extensionName: "Roblox+",
      chromeExtensionId: "jfbnmfgkohlfclfnplnlenbalpppohkm",
      hiddenThemesExtracted: ["obc-theme-v2", "easter-theme-v2", "darkblox-theme"],
      injectedNodesRemoved: ["#navbar-rplus", "#rplus-quickinfo", "Control Panel sidebar link", "2x ul.rplus-stream-list"],
      hijackedNavRestored: "Top navbar 'Robux' (a.buy-robux) had been overwritten to 'Trade' (/my/money.aspx#/#TradeItems_tab)",
    },
    environmentUrls,
    deepForensics: manifest.deepForensics || null,
    mediaExtrasSummary: manifest.mediaExtras?.summary || null,
  };

  return { dump, uidToName };
}

function renderMarkdownDump(dump, manifest) {
  const lines = [];
  lines.push("# 2019 Roblox Home Snapshot — Full Forensic Data Dump");
  lines.push("");
  lines.push(`> Auto-generated from \`ORIGINAL.html\` (\`${dump.snapshotMeta.bytes.toLocaleString()}\` bytes, \`${dump.snapshotMeta.lines.toLocaleString()}\` lines).`);
  lines.push("");
  lines.push("## 1. Account & Snapshot Forensics");
  lines.push("");
  lines.push("| Field | Value |");
  lines.push("|---|---|");
  lines.push(`| Username / User ID | \`${dump.account.username}\` (\`${dump.account.userId}\`) |`);
  lines.push(`| Snapshot Window | ${dump.snapshotMeta.estimatedSnapshotDate} |`);
  lines.push(`| Server Machine ID | \`${dump.snapshotMeta.serverMachineId}\` |`);
  lines.push(`| Region Clue | \`${dump.snapshotMeta.regionHint || "N/A"}\` |`);
  lines.push(`| Age / Gender (DFP Targeting) | \`${dump.account.ageBracketLabel}\` (Age \`${dump.account.adTargetingAge}\`, \`${dump.account.adTargetingGender}\`) |`);
  lines.push(`| Membership / Robux | ${dump.account.membershipClass} / \`${dump.account.robuxBalance} Robux\` |`);
  lines.push(`| Counts | \`${dump.account.totalFriendsShown}\` Friends, \`${dump.account.friendRequestsCount}\` Friend Requests, \`${dump.account.unreadMessagesCount}\` Unread Messages, \`${dump.account.unreadChatConversations}\` Unread Chats |`);
  lines.push("");

  lines.push(`## 2. All ${dump.chats.length} Chat Conversations (Visible + Hidden Spans)`);
  lines.push("");
  lines.push("| # | Date | Type | Unread | Conversation / Members | Message / Hidden Link | Conv ID |");
  lines.push("|---|---|---|---|---|---|---|");
  for (const c of dump.chats) {
    const msg = (c.preview || "").replaceAll("|", "\\|");
    const title = c.title.replaceAll("|", "\\|");
    lines.push(`| ${c.index} | ${c.timestamp} | ${c.type} | ${c.unread ? "**UNREAD**" : "read"} | ${title} | ${msg} | \`${c.conversationId}\` |`);
  }
  lines.push("");

  lines.push(`## 3. Hidden Place IDs & VIP Server Links (${dump.hiddenPlaceIds.length} Found)`);
  lines.push("");
  lines.push("| Place ID | Source | Occurrences | URL / VIP Code |");
  lines.push("|---|---|---|---|");
  for (const p of dump.hiddenPlaceIds) {
    const extra = p.privateServerLinkCode ? ` (VIP code: \`${p.privateServerLinkCode}\`)` : "";
    lines.push(`| \`${p.placeId}\` | \`${p.source}\` | ${p.occurrences} | ${p.url}${extra} |`);
  }
  lines.push("");

  lines.push(`## 4. Home Page Games (${dump.stats.totalGameCards} Cards / ${dump.stats.uniqueHomeGames} Unique)`);
  lines.push("");
  for (const sec of dump.gameSections) {
    lines.push(`### ${sec.section} (${sec.count})`);
    lines.push("");
    lines.push("| # | Title | Rating | Playing |");
    lines.push("|---|---|---|---|");
    for (const g of sec.games) {
      lines.push(`| ${g.index} | ${g.title.replaceAll("|", "\\|")} | ${g.votePercentage} | ${g.playingCount} |`);
    }
    lines.push("");
  }

  lines.push(`## 5. All ${dump.allDiscoveredUsers.length} Discovered Users (Friends Row + DMs + Group Chats)`);
  lines.push("");
  lines.push("| Username | User ID | Found In | Last Chat |");
  lines.push("|---|---|---|---|");
  for (const u of dump.allDiscoveredUsers) {
    lines.push(
      `| ${u.username} | ${u.userId ? `\`${u.userId}\`` : "—"} | ${u.sources.join(", ")} | ${u.lastChatTimestamp || "—"} |`
    );
  }
  lines.push("");

  if (dump.unresolvedGroupUids.length > 0) {
    lines.push("### Extra Hidden User IDs from Group Chat Avatar `title` Attributes");
    lines.push("");
    lines.push("| Hidden User ID | Group Chat | Candidate Members |");
    lines.push("|---|---|---|");
    for (const u of dump.unresolvedGroupUids) {
      lines.push(`| \`${u.userId}\` | ${u.foundInGroup} | ${u.possibleUsernames.join(", ")} |`);
    }
    lines.push("");
  }

  lines.push(`## 6. 2019 Roblox Microservice Environment URLs (${dump.stats.environmentUrlsCount})`);
  lines.push("");
  lines.push("| Key | Endpoint |");
  lines.push("|---|---|");
  for (const [k, v] of Object.entries(dump.environmentUrls)) {
    lines.push(`| \`${k}\` | ${v} |`);
  }
  lines.push("");

  const df = dump.deepForensics;
  if (df) {
    lines.push(`## 7. Account Evolution Timeline (2015–2019 Cross-Source Forensics)`);
    lines.push("");
    lines.push(`> Excavated from **${df.sourcesScanned.myActivityFilesScanned}** Google \`MyActivity.html\` files across 4 accounts (${df.sourcesScanned.googleActivityAccounts.join(", ")}) totaling **${df.sourcesScanned.totalRobloxActivityEntries.toLocaleString()}** Roblox activity entries and **${df.sourcesScanned.uniqueRobloxUrlsFound}** unique \`roblox.com\` URLs.`);
    lines.push("");
    lines.push("| Timestamp | Source | Age | Msgs | Friend Req | Milestone |");
    lines.push("|---|---|---|---|---|---|");
    for (const ev of df.accountEvolution) {
      lines.push(`| ${ev.date} | \`${ev.account}\` | ${ev.ageBracket || "—"} | ${ev.messages ?? "—"} | ${ev.friendRequests ?? "—"} | ${ev.event.replaceAll("|", "\\|")} |`);
    }
    lines.push("");

    lines.push(`## 8. Cross-Era Friends (July 2017 ↔ March 2019)`);
    lines.push("");
    lines.push(`- **July 9, 2017 Chat & Party Roster**: \`${df.crossEraFriends.july2017TotalInChatRoster}\` friends (\`${df.crossEraFriends.july2017InGameCount}\` In Game, \`${df.crossEraFriends.july2017OnlineCount}\` Online, \`${df.crossEraFriends.july2017OfflineCount}\` Offline)`);
    lines.push(`- **Dec 5, 2017 Following List**: \`${df.crossEraFriends.dec2017FollowingCount}\` accounts (${df.crossEraFriends.dec2017Following.join(", ")})`);
    lines.push(`- **Persistent Friends (present in BOTH July 2017 & March 2019 — ${df.crossEraFriends.persistent2017To2019Count} users)**:`);
    lines.push("");
    lines.push("| Username | July 9, 2017 Live Status | Still in March 2019 Snapshot |");
    lines.push("|---|---|---|");
    for (const p of df.crossEraFriends.persistent2017To2019) {
      lines.push(`| ${p.username} | ${p.jul2017Status} | Yes |`);
    }
    lines.push("");

    lines.push(`## 9. All ${df.discoveredPlaces.length} Place IDs Found Across Google Activity (2015–2026)`);
    lines.push("");
    lines.push("| Place ID | Slug | Date | Account | URL |");
    lines.push("|---|---|---|---|---|");
    for (const p of df.discoveredPlaces) {
      lines.push(`| \`${p.placeId}\` | ${p.slug || "—"} | ${p.date || "—"} | \`${p.account}\` | ${p.url} |`);
    }
    lines.push("");

    lines.push(`## 10. All ${df.discoveredLibraryAssets.length} Library Assets, ${df.discoveredGroups.length} Groups, ${df.discoveredVisitedUsers.length} Visited Profiles, GamePasses & Extensions`);
    lines.push("");
    lines.push("### Library Assets & Catalog");
    lines.push("");
    lines.push("| Asset ID | Type | Slug | Date | URL |");
    lines.push("|---|---|---|---|---|");
    for (const a of df.discoveredLibraryAssets) {
      lines.push(`| \`${a.assetId}\` | Library | ${a.slug || "—"} | ${a.date || "—"} | ${a.url} |`);
    }
    for (const c of df.discoveredCatalogItems) {
      lines.push(`| \`${c.assetId}\` | Catalog | ${c.slug || "—"} | ${c.date || "—"} | ${c.url} |`);
    }
    for (const gp of df.discoveredGamePasses) {
      lines.push(`| \`${gp.gamePassId}\` | GamePass | ${gp.slug || "—"} | ${gp.date || "—"} | ${gp.url} |`);
    }
    lines.push("");

    lines.push("### Groups & Visited User Profiles");
    lines.push("");
    lines.push("| Type | ID | Name / Slug | Date | URL |");
    lines.push("|---|---|---|---|---|");
    for (const g of df.discoveredGroups) {
      lines.push(`| Group | \`${g.groupId}\` | ${g.slug || "—"} | ${g.date || "—"} | ${g.url} |`);
    }
    for (const u of df.discoveredVisitedUsers) {
      lines.push(`| User | \`${u.userId}\` | ${u.username || "—"} | ${u.date || "—"} | ${u.url} |`);
    }
    lines.push("");

    lines.push("### Chrome Web Store Roblox Extensions Found in Search History");
    lines.push("");
    for (const ext of df.discoveredChromeExtensions) {
      lines.push(`- \`${ext.extensionId}\` — **${ext.slug}** (${ext.date || "unknown date"}, \`${ext.account}\`)`);
    }
    lines.push("");

    lines.push("## 11. Yearly Roblox Activity Distribution (2015–2026) & Top 25 Clean Searches");
    lines.push("");
    const redSum = df.redactionSummary;
    lines.push(
      `> Full exact-to-the-second chronological log of all **${df.strictTimelineCount || 0}** Roblox entries (\`${df.timelineSpan || "2015-10-20 to 2026-05-05"}\`) is archived in \`assets/roblox-timeline-full.json\` and browsable interactively in \`archive.html\` (**Full History Log** tab).` +
        (redSum
          ? ` **${redSum.timelineEntriesRedacted}** free Robux, Roblox exploit/hack, and third-party Robux shop entries have been redacted for moderation & anti-spam compliance.`
          : "")
    );
    lines.push("");
    lines.push("| Year | Roblox Activity Entries |");
    lines.push("|---|---|");
    for (const [yr, cnt] of Object.entries(df.activityByYear)) {
      lines.push(`| ${yr} | ${cnt} |`);
    }
    lines.push("");
    lines.push("| # | Query | Count |");
    lines.push("|---|---|---|");
    df.topRobloxSearchQueries.forEach((q, i) => {
      lines.push(`| ${i + 1} | ${q.query.replaceAll("|", "\\|")} | ${q.count} |`);
    });
    lines.push("");

    lines.push(`## 12. Roblox Audio Archive Inventory (${df.robloxAudioArchive.totalFiles} files, ${(df.robloxAudioArchive.totalBytes / 1024 / 1024).toFixed(1)} MB)`);
    lines.push("");
    const audSum = df.robloxAudioArchive.summary;
    if (audSum) {
      lines.push(
        `> **Asset ID Breakdown (cross-verified via Roblox public API, \`@wikiepeidia\` Favorites, CSV/Twitch archives & 7 screenshots):** \`${audSum.publicIds}\` verified public Roblox Audio IDs · \`${audSum.bypassedAudios}\` bypassed Creator Store audios (IDs redacted for moderation / anti-spam compliance) · \`${audSum.pre2022Unrecorded}\` pre-2022 archive with unrecorded ID · \`${audSum.screenshots}\` reference screenshots · \`${audSum.metadataFiles}\` upload draft HTML.` +
          (df.robloxAudioArchive.internetArchiveUrl
            ? ` **Live Internet Archive Mirror:** ${df.robloxAudioArchive.internetArchiveUrl} (full cross-source catalog in \`ROBLOX-AUDIO-ARCHIVE.md\`).`
            : "")
      );
      lines.push("");
    }
    lines.push("| File | Roblox Asset ID / Status | Track / Notes | Type | Size (KB) |");
    lines.push("|---|---|---|---|---|");
    for (const f of df.robloxAudioArchive.files) {
      const idCell = f.status === "public-id" ? `\`${f.assetId}\`` : (f.assetId || "Bypassed audio (ID redacted)").replaceAll("|", "\\|");
      const notesCell = (f.notes || "—").replaceAll("|", "\\|");
      lines.push(`| ${f.name.replaceAll("|", "\\|")} | ${idCell} | ${notesCell} | \`${f.ext}\` | ${(f.bytes / 1024).toFixed(1)} |`);
    }
    lines.push("");
  }

  const mx = manifest?.mediaExtras;
  if (mx) {
    lines.push(`## 13. YouTube Watch History (Wayback & IA Mirrors), Twitch Highlights & Internet Archive Shelf`);
    lines.push("");
    lines.push(
      `> Full dataset archived in \`assets/roblox-media-extras.json\` and browsable interactively in \`archive.html\` (**YouTube, Twitch & Web Archive** tab): **${mx.summary.youtubeVideosTotal}** clean Roblox YouTube videos (**${mx.summary.youtubeWithAnyArchiveMirror}** with Wayback Machine / Internet Archive mirrors; **${mx.summary.youtubeImplicitGameOnly}** implicit game-only titles), **${mx.summary.twitchHighlightsTotal}** clean Twitch Roblox chat highlights (\`2018–2026\`), **${mx.summary.implicitGoogleQueriesMerged}** implicit Roblox Google queries merged into \`assets/roblox-timeline-full.json\`, and **${mx.summary.internetArchiveItemsTotal}** live Internet Archive items.`
    );
    lines.push("");
    lines.push(`### Internet Archive Roblox Preservation Shelf (${mx.internetArchiveItems.length} Live Items)`);
    lines.push("");
    lines.push("| Date | Category | Title | Type | Archive.org URL |");
    lines.push("|---|---|---|---|---|");
    for (const it of mx.internetArchiveItems) {
      lines.push(`| ${it.date} | ${it.category} | ${it.title.replaceAll("|", "\\|")} | \`${it.mediatype}\` | ${it.url} |`);
    }
    lines.push("");
    lines.push("### Roblox YouTube Watch History by Game");
    lines.push("");
    lines.push("| Game / Topic | Unique Videos |");
    lines.push("|---|---|");
    for (const [g, c] of Object.entries(mx.summary.youtubeByGame)) {
      lines.push(`| ${g} | ${c} |`);
    }
    lines.push("");
    const mirrored = mx.youtubeVideos.filter((v) => v.waybackUrl || v.iaUrl);
    lines.push(`### Roblox YouTube Videos Preserved on Wayback Machine / Internet Archive (${mirrored.length})`);
    lines.push("");
    lines.push("| Date | Game | Video ID | Title | Archive Mirror(s) |");
    lines.push("|---|---|---|---|---|");
    for (const v of mirrored) {
      const mirrors = [
        v.waybackUrl ? `[Wayback](${v.waybackUrl})` : "",
        v.iaUrl ? `[Archive.org](${v.iaUrl})` : "",
      ].filter(Boolean).join(" · ");
      lines.push(`| ${v.date || "—"} | ${v.game} | \`${v.videoId}\` | ${v.title.replaceAll("|", "\\|")} | ${mirrors} |`);
    }
    lines.push("");
    lines.push(`### Clean Twitch Roblox Chat Highlights (${mx.twitchHighlights.length} Entries, 2018–2026)`);
    lines.push("");
    lines.push("| Timestamp | Game | Message |");
    lines.push("|---|---|---|");
    for (const t of mx.twitchHighlights) {
      lines.push(`| ${t.date} | ${t.game} | ${t.message.replaceAll("|", "\\|")} |`);
    }
    lines.push("");
    if (mx.expiredPrivateServerLinks?.length) {
      lines.push(`### Expired Historical VIP Private Server Links (${mx.expiredPrivateServerLinks.length})`);
      lines.push("");
      lines.push("| Date | Game | Place ID | Source | Status | URL |");
      lines.push("|---|---|---|---|---|---|");
      for (const v of mx.expiredPrivateServerLinks) {
        lines.push(`| ${v.date} | ${v.game} | \`${v.placeId}\` | ${v.source} | ${v.status} | ${v.url} |`);
      }
      lines.push("");
    }

    if (mx.creatorPortfolio && mx.openaiRobloxForensics) {
      const cp = mx.creatorPortfolio;
      const oa = mx.openaiRobloxForensics;
      lines.push(`## 14. \`@wikiepeidia\` Creator Portfolio (2016–2026) & OpenAI Roblox Dev Forensics`);
      lines.push("");
      lines.push(
        `> Excavated from public Roblox creator metadata and sanitized OpenAI ChatGPT Roblox Studio logs (\`${oa.span}\`; **${oa.summary.conversationsCleanCurated}** clean curated Roblox dev conversations out of ${oa.summary.conversationsScannedMatchingRoblox} scanned; exploit/bypass/profane/personal records excluded per \`AGENTS.md\`). Full dataset in \`assets/roblox-media-extras.json\` and browsable in \`archive.html\` (**Creator & Dev Forensics** tab).`
      );
      lines.push("");
      lines.push(`### \`@wikiepeidia\` Public & Discovered Roblox Experiences (${cp.publicPlaces.length})`);
      lines.push("");
      lines.push("| Place ID | Name | Created | Visits | Visibility | Notes |");
      lines.push("|---|---|---|---|---|---|");
      for (const p of cp.publicPlaces) {
        lines.push(
          `| \`${p.placeId}\` | ${p.name.replaceAll("|", "\\|")} | ${p.created} | ${p.visits == null ? "—" : p.visits.toLocaleString()} | ${p.visibility} | ${p.notes.replaceAll("|", "\\|")} |`
        );
      }
      lines.push("");
      lines.push(`### \`@wikiepeidia\` Clean Original Audio Uploads (${cp.originalAudioUploads.length}, 2019–2026)`);
      lines.push("");
      lines.push("| Asset ID | Era | Created | Title |");
      lines.push("|---|---|---|---|");
      for (const a of cp.originalAudioUploads) {
        lines.push(`| \`${a.assetId}\` | ${a.era} | ${a.created} | ${a.title.replaceAll("|", "\\|")} |`);
      }
      lines.push("");
      lines.push(`### \`@wikiepeidia\` Game Thumbnails & Decals (${cp.gameThumbnailsAndDecals.length}, 2017–2024)`);
      lines.push("");
      lines.push("| Asset ID | Kind | Created | Name |");
      lines.push("|---|---|---|---|");
      for (const im of cp.gameThumbnailsAndDecals) {
        lines.push(`| \`${im.assetId}\` | ${im.kind} | ${im.created} | ${im.name.replaceAll("|", "\\|")} |`);
      }
      lines.push("");
      lines.push(`### Sanitized OpenAI Roblox Dev Forensics (${oa.summary.conversationsCleanCurated} Conversations · ${oa.summary.recoveredPre2022CommunityAudioIds + oa.summary.recoveredPre2022OfficialAudioIds} Pre-2022 Studio Audio IDs)`);
      lines.push("");
      lines.push("| Category | Curated Conversations |");
      lines.push("|---|---|");
      for (const [cat, cnt] of Object.entries(oa.summary.byCategory)) {
        lines.push(`| ${cat} | ${cnt} |`);
      }
      lines.push("");
      lines.push(`- **External Places Referenced:** ${oa.discoveredExternalPlaces.map((p) => `\`${p.placeId}\` (${p.name} by \`@${p.creator}\`)`).join(", ")}`);
      lines.push(`- **Clean Pre-2022 Roblox Audio IDs Recovered from Studio Logs:** \`${oa.summary.recoveredPre2022CommunityAudioIds}\` community audio IDs + \`${oa.summary.recoveredPre2022OfficialAudioIds}\` official APM/ProSoundEffects/Monstercat IDs (full searchable table in \`assets/roblox-media-extras.json\` & \`archive.html\`).`);
      if (mx.socialExportAudit) {
        const sa = mx.socialExportAudit;
        lines.push(`- **Anonymized Social Export Audit:** \`${sa.publicPostsAndCommentsRobloxHits}\` public Roblox posts/comments, \`${sa.robloxUrlsOrAssetIdsFound}\` Roblox URLs/IDs, \`${sa.directMessageRobloxMentions}\` casual Roblox/Bee Swarm chat mentions (\`${sa.mentionYears}\`; ${sa.privacyNote}).`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

async function extractThemesAndRestoreDom(manifest) {
  console.log("[4/6] Excavating forensic archive dump from ORIGINAL.html...");
  const rawHtml = await fs.readFile(ORIGINAL_HTML, "utf8");
  const $ = cheerio.load(rawHtml, { decodeEntities: false });

  const { dump, uidToName } = buildForensicDump(rawHtml, $, manifest);
  await fs.writeFile(OUTPUT_DUMP_JSON, JSON.stringify(dump, null, 2) + "\n", "utf8");
  await fs.writeFile(OUTPUT_DUMP_MD, renderMarkdownDump(dump, manifest), "utf8");
  console.log(
    `  [OK] Dumped ${dump.stats.totalChatConversations} chats, ${dump.stats.totalUniqueDiscoveredUsers} users, ` +
      `${dump.stats.totalGameCards} game cards, ${dump.stats.hiddenPlaceIdsFound} hidden PlaceIds -> archive-dump.json & ARCHIVE-DUMP.md`
  );

  console.log("[5/6] Extracting hidden Roblox+ themes & cleaning 2019 DOM...");

  // 1. Extract the 3 hidden Roblox+ theme <style> blocks and remove all 5 Roblox+ styles
  const extracted = { obc: 0, easter: 0, darkblox: 0, rplusIcons: 0 };
  for (const el of $("style").toArray()) {
    const css = $(el).text() || "";
    if (css.includes(".obc-theme-v2")) {
      const fixed = css.replaceAll(OBC_BG_URL, "obc/obc-bg.jpg").trim() + "\n";
      await fs.writeFile(path.join(THEMES_DIR, "obc-theme-v2.css"), fixed, "utf8");
      $(el).remove();
      extracted.obc++;
    } else if (css.includes(".easter-theme-v2")) {
      const fixed =
        css
          .replaceAll("chrome-extension://jfbnmfgkohlfclfnplnlenbalpppohkm/images/themes/easter/", "easter/")
          .trim() + "\n";
      await fs.writeFile(path.join(THEMES_DIR, "easter-theme-v2.css"), fixed, "utf8");
      $(el).remove();
      extracted.easter++;
    } else if (css.includes(".darkblox-theme")) {
      await fs.writeFile(path.join(THEMES_DIR, "darkblox-theme.css"), css.trim() + "\n", "utf8");
      $(el).remove();
      extracted.darkblox++;
    } else if (css.includes("rplus-icon") || css.includes("jfbnmfgkohlfclfnplnlenbalpppohkm")) {
      $(el).remove();
      extracted.rplusIcons++;
    }
  }
  console.log("  [OK] Extracted themes & stripped Roblox+ styles:", extracted);

  // 2. Remove Roblox+ injected DOM elements
  let removedRplus = 0;
  for (const sel of ["#navbar-rplus", "#rplus-quickinfo", "ul.rplus-stream-list"]) {
    const found = $(sel);
    removedRplus += found.length;
    found.remove();
  }
  $('a[href="/my/account?tab=rplus"]').each((_, el) => {
    const li = $(el).closest("li");
    if (li.length) {
      li.remove();
      removedRplus++;
    }
  });
  $("[data-extension-stream]").removeAttr("data-extension-stream");

  // Restore Roblox+-hijacked 4th top nav link ("Trade" -> vanilla 2019 "Robux")
  let restoredRobux = 0;
  $("a.buy-robux").each((_, el) => {
    const $a = $(el);
    if ($a.attr("href") === "/my/money.aspx#/#TradeItems_tab") {
      $a.attr("href", "https://www.roblox.com/upgrades/robux?ctx=nav").text("Robux");
      restoredRobux++;
    }
  });
  console.log(`  [OK] Removed ${removedRplus} Roblox+ DOM nodes; restored ${restoredRobux} 'Robux' nav links`);

  // 3. Strip dead/tracking/extension scripts & tracking pixels
  let removedScripts = 0;
  $("script").each((_, el) => {
    const stype = ($(el).attr("type") || "").toLowerCase();
    if (stype === "text/template") return;
    $(el).remove();
    removedScripts++;
  });
  $("noscript").remove();
  $('img[src*="scorecardresearch.com"]').remove();
  console.log(`  [OK] Stripped ${removedScripts} dead/tracking/extension scripts`);

  // 4. Clean <head> <link> tags and attach local 2019 CSS + extracted themes
  const $head = $("head");
  $head.find("link").each((_, el) => {
    const rel = ($(el).attr("rel") || "").toLowerCase();
    if (/\b(stylesheet|preload|manifest|icon)\b/.test(rel)) {
      $(el).remove();
    }
  });

  $head.append('\n    <link rel="icon" href="assets/img/favicon.ico">');
  for (const cssPath of [
    "assets/css/base-gotham.css",
    "assets/css/leanbase.css",
    "assets/css/page-home.css",
    "assets/css/microfrontends-2019.css",
    "themes/obc-theme-v2.css",
    "themes/easter-theme-v2.css",
    "themes/darkblox-theme.css",
    "themes/rplus/rplus-ui.css",
  ]) {
    $head.append(`\n    <link rel="stylesheet" href="${cssPath}">`);
  }

  // Add opt-in Roblox+ 2019 UI icons (hidden by default; revealed via the 'Roblox+ UI' toggle)
  const $navIcons = $(".rbx-navbar-icon-group").first();
  if ($navIcons.length) {
    $navIcons.prepend('<li id="r2019-navbar-rplus" class="navbar-icon-item"><a class="r2019-rplus-icon-32x32" title="Roblox+ 2019 (Official GitHub icon_32x32.png)"></a></li>');
  }
  const $upgradeLi = $("#navigation li.rbx-upgrade-now").first();
  if ($upgradeLi.length) {
    $upgradeLi.before('<li id="r2019-nav-rplus"><a href="#rplus-panel" data-rplus-panel="1" class="dynamic-overflow-container text-nav"><div><span class="r2019-rplus-navicon"></span></div><span class="font-header-2 dynamic-ellipsis-item">Control Panel</span></a></li>');
  }

  // 5. Localize live images.rbxcdn.com imgs & wire recovered Wayback 2019 thumbnails / real avatars
  const htmlRbxImgs = [];
  $("img").each((_, el) => {
    const src = $(el).attr("src") || "";
    if (src.includes("images.rbxcdn.com")) htmlRbxImgs.push(src);
  });
  const downloadedHtmlImgs = await downloadAssetPool(htmlRbxImgs);

  let localizedImgs = 0;
  let waybackThumbsUsed = 0;
  let placeIconsUsed = 0;
  let realAvatarsUsed = 0;
  let fallbackAvatars = 0;
  let fallbackGames = 0;

  const unameToUid = manifest.usernameToUserId || {};

  $("img").each((_, el) => {
    const $img = $(el);
    const src = $img.attr("src") || "";
    if (downloadedHtmlImgs.has(src)) {
      $img.attr("data-original-src", src);
      $img.attr("src", `assets/img/${downloadedHtmlImgs.get(src)}`);
      localizedImgs++;
    } else if (/^https?:\/\/t\d\.rbxcdn\.com\//.test(src)) {
      $img.attr("data-original-src", src);
      $img.removeAttr("ng-src");

      // Priority 1: Authentic 2019 Wayback Machine exact thumbnail hash
      if (manifest.waybackThumbs?.[src]) {
        $img.attr("src", manifest.waybackThumbs[src]);
        $img.attr("data-recovery-source", "wayback-2019");
        waybackThumbsUsed++;
        return;
      }

      if ($img.hasClass("game-card-thumb")) {
        const title = cleanSpaces($img.attr("alt") || $img.attr("title") || "Roblox Game");
        const titleLow = title.toLowerCase();
        const titleIconMap = {
          "mining simulator": manifest.reconGameIcons?.["mining-sim"],
          "tradelands": manifest.reconGameIcons?.["tradelands"],
          "ultimate driving: westover islands": manifest.reconGameIcons?.["ultimate-driving"],
          "adonis admin house": manifest.reconGameIcons?.["adonis-admin"],
          "car crash simulator": manifest.reconGameIcons?.["car-crash-sim"],
          "plane roleplay": manifest.reconGameIcons?.["plane-roleplay"],
        };
        // Priority 2: Verified Place ID from ORIGINAL.html (Bubble Gum Simulator = 2512643572) or verified classic game icon
        if (titleLow === "bubble gum simulator" && manifest.placeIcons?.["2512643572"]) {
          $img.attr("src", manifest.placeIcons["2512643572"]);
          $img.attr("data-recovery-source", "roblox-place-icon");
          placeIconsUsed++;
        } else if (titleIconMap[titleLow]) {
          $img.attr("src", titleIconMap[titleLow]);
          $img.attr("data-recovery-source", "roblox-classic-icon");
          placeIconsUsed++;
        } else {
          $img.attr("src", makeGameTileSvg(title));
          fallbackGames++;
        }
      } else {
        let label = "";
        let uid = "";
        const titleUid = ($img.attr("title") || "").trim();
        if ($img.attr("id") === "home-avatar-thumb") {
          label = "wikiepeidia";
          uid = "186311650";
        } else if ($img.closest(".avatar-group").length && titleUid) {
          uid = titleUid;
          label = uidToName.get(titleUid) || `U${titleUid.slice(-2)}`;
        } else {
          const $li = $img.closest("li");
          if ($li.length) {
            const liId = $li.attr("id") || "";
            if (liId.startsWith("people-")) uid = liId.replace("people-", "");
            label = cleanSpaces($li.find(".friend-name, .chat-friend-name").first().text());
            if (!uid && label) uid = unameToUid[label.toLowerCase()] || "";
          }
        }
        if (uid && manifest.userAvatars?.[uid]) {
          $img.attr("src", manifest.userAvatars[uid]);
          $img.attr("data-recovery-source", "roblox-avatar-headshot");
          realAvatarsUsed++;
        } else {
          $img.attr("src", makeAvatarSvg(label || "Robloxian"));
          fallbackAvatars++;
        }
      }
    }
  });

  console.log(
    `  [OK] Localized ${localizedImgs} images.rbxcdn.com | ` +
      `${waybackThumbsUsed} authentic 2019 Wayback thumbs | ${placeIconsUsed} verified Place icons | ` +
      `${realAvatarsUsed} real Roblox avatars | ${fallbackAvatars} avatar SVGs & ${fallbackGames} game SVGs`
  );

  // 6. Set html lang, attach interactive offline script, and write output with <!DOCTYPE html>
  $("html").attr("lang", "en");
  $("body").append('\n    <script src="assets/js/restored-2019.js"></script>\n');

  console.log(`[6/6] Writing ${path.basename(OUTPUT_HTML)}...`);
  let out = $.html();
  if (!/^<!doctype\s+html>/i.test(out.trimStart())) {
    out = "<!DOCTYPE html>\n" + out;
  }
  await fs.writeFile(OUTPUT_HTML, out, "utf8");
  console.log(`  [DONE] Restored 2019 Roblox DOM written to ${OUTPUT_HTML}`);
}

async function main() {
  await ensureDirs();
  const manifest = await loadRecoveryManifest();
  await fetchAndLocalizeCss(manifest);
  await fetchThemeAssets();
  await extractThemesAndRestoreDom(manifest);
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
