#!/usr/bin/env node
/**
 * 2017-2018 Roblox Ctrl+A Page Reconstructor
 * Builds authentic, theme-compatible offline HTML pages inside restored-pages/
 * from the verbatim Ctrl+A Google Activity search pastes excavated from:
 *   - phamtheminh2409/Tìm kiếm/MyActivity.html
 *   - dtichoai/Search/MyActivity.html
 * Uses our locally cached 2019 Roblox CSS, GothamSSm fonts, SVG sprites,
 * extracted Roblox+ themes (OBC V2, Easter V2, Darkblox), and recovered thumbnails/avatars.
 */

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "restored-pages");

const PALETTES = [
  ["#00a2ff", "#0074bd", "#e6f6ff"],
  ["#02b757", "#017a3a", "#e6fff1"],
  ["#f68802", "#c46200", "#fff4e6"],
  ["#a359ff", "#6e2cc4", "#f4ebff"],
  ["#e2231a", "#a3140d", "#ffebeb"],
  ["#00b3b3", "#007a7a", "#e6ffff"],
  ["#e85aad", "#b03279", "#ffebf7"],
  ["#5c6bc0", "#3949ab", "#eef0ff"],
];

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function hashInt(str) {
  return parseInt(crypto.createHash("md5").update(str).digest("hex").slice(0, 8), 16);
}

function svgUri(svg) {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function makeAvatarSvg(username) {
  const clean = (username || "R").trim();
  const [c1, c2, bg] = PALETTES[hashInt(clean) % PALETTES.length];
  let init = clean
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  if (!init) init = clean.slice(0, 2).toUpperCase() || "R";
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110" width="110" height="110">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="110" height="110" fill="${bg}"/>
    <circle cx="55" cy="40" r="20" fill="url(#g)"/>
    <path d="M22 104 C22 76, 36 66, 55 66 C74 66, 88 76, 88 104 Z" fill="url(#g)"/>
    <text x="55" y="47" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#fff">${esc(init)}</text>
  </svg>`);
}

function makeTileSvg(title, yearLabel = "2018") {
  const clean = (title || "Game").trim();
  const [c1, c2] = PALETTES[hashInt(clean) % PALETTES.length];
  const words = clean.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur.length + w.length + 1 <= 15) cur = `${cur} ${w}`.trim();
    else {
      if (cur) lines.push(cur);
      cur = w.slice(0, 15);
    }
    if (lines.length === 3) break;
  }
  if (cur && lines.length < 3) lines.push(cur);
  const startY = 80 - (lines.length - 1) * 10;
  const textSvg = lines
    .map(
      (l, i) =>
        `<text x="75" y="${startY + i * 20}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" fill="#fff">${esc(l)}</text>`
    )
    .join("");
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" width="150" height="150">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>
      <pattern id="st" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="5" fill="#fff" fill-opacity="0.11"/></pattern>
    </defs>
    <rect width="150" height="150" fill="url(#bg)"/>
    <rect width="150" height="150" fill="url(#st)"/>
    <rect x="10" y="10" width="130" height="130" rx="8" fill="#000" fill-opacity="0.18" stroke="#fff" stroke-opacity="0.22"/>
    <rect x="53" y="18" width="44" height="16" rx="8" fill="#fff" fill-opacity="0.22"/>
    <text x="75" y="30" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#fff">${esc(yearLabel)}</text>
    ${textSvg}
  </svg>`);
}

let reconManifest = { avatars: {}, gameMedia: {}, gameIcons: {} };
let deepManifest = { userAvatars: {}, usernameToUserId: {} };
try {
  reconManifest = JSON.parse(await fs.readFile(path.join(ROOT, "assets/thumbs/reconstructed/manifest.json"), "utf8"));
} catch {}
try {
  deepManifest = JSON.parse(await fs.readFile(path.join(ROOT, "assets/recovery-manifest.json"), "utf8"));
} catch {}

function avatarFor(username) {
  const k = (username || "").toLowerCase();
  if (reconManifest.avatars?.[k]?.path) return "../" + reconManifest.avatars[k].path;
  const uid = deepManifest.usernameToUserId?.[k];
  if (uid && deepManifest.userAvatars?.[uid]) return "../" + deepManifest.userAvatars[uid];
  return makeAvatarSvg(username);
}

function gameIconFor(slug, fallbackTitle, year = "2018") {
  if (slug && reconManifest.gameIcons?.[slug]) return "../" + reconManifest.gameIcons[slug];
  return makeTileSvg(fallbackTitle, year);
}

function badgeImgFor(slug, fallbackHtml) {
  if (slug && reconManifest.badges?.[slug]?.path) {
    return `<img src="../${reconManifest.badges[slug].path}" alt="${esc(reconManifest.badges[slug].name)}" style="width:68px;height:68px;border-radius:50%;object-fit:cover;box-shadow:0 2px 6px rgba(0,0,0,0.22);">`;
  }
  return fallbackHtml;
}

function gameHeroFor(slug, fallbackTitle, year = "2018") {
  if (slug && reconManifest.gameMedia?.[slug]) return "../" + reconManifest.gameMedia[slug];
  return makeTileSvg(fallbackTitle, year);
}

function renderShell({
  pageTitle,
  eraYear = "2018",
  loggedIn = true,
  username = "wikiepeidia",
  ageBracket = "<13",
  robux = "0",
  messagesCount = 129,
  friendsReqCount = 113,
  hasForum = false,
  navLabels = ["Games", "Catalog", "Develop", "Robux"],
  sidebarLabels = null,
  bannerTitle,
  bannerMeta,
  extraBannerButtons = "",
  rawSourceText,
  mainHtml,
  chatHtml = "",
  footerCopyright = "©2018 Roblox Corporation. Roblox, the Roblox logo, Robux, Bloxy, and Powering Imagination are among our registered and unregistered trademarks in the U.S. and other countries.",
  extraScript = "",
}) {
  const sb = sidebarLabels || {
    home: "Home",
    profile: "Profile",
    messages: "Messages",
    friends: "Friends",
    avatar: "Avatar",
    inventory: "Inventory",
    trade: "Trade",
    groups: "Groups",
    forum: "Forum",
    blog: "Blog",
    shop: "Shop",
    upgrade: "Upgrade Now",
  };

  const rightNav = loggedIn
    ? `<div class="navbar-right rbx-navbar-right">
        <ul class="nav navbar-right rbx-navbar-icon-group">
          <li id="r2019-navbar-rplus" class="navbar-icon-item"><a class="r2019-rplus-icon-32x32" title="Roblox+ 2019"></a></li>
          <li id="navbar-setting" class="navbar-icon-item">
            <a class="rbx-menu-item roblox-popover-close" data-toggle="popover"><span class="icon-nav-settings" id="nav-settings"></span></a>
            <div class="rbx-popover-content">
              <ul class="dropdown-menu" role="menu">
                <li><a class="rbx-menu-item" href="/my/account">Settings</a></li>
                <li><a class="rbx-menu-item" href="/info/help">Help</a></li>
                <li><a class="rbx-menu-item" href="#logout">Logout</a></li>
              </ul>
            </div>
          </li>
          <li id="navbar-robux" class="navbar-icon-item">
            <a id="nav-robux-icon" class="nav-robux-icon rbx-menu-item" data-toggle="popover">
              <span class="icon-nav-robux" id="nav-robux"></span>
              <span class="rbx-text-navbar-right text-header" id="nav-robux-amount">${esc(robux)}</span>
            </a>
            <div class="rbx-popover-content">
              <ul class="dropdown-menu" role="menu">
                <li><a href="/My/Money.aspx" class="rbx-menu-item">${esc(robux)}&nbsp;Robux</a></li>
                <li><a href="/upgrades/robux" class="rbx-menu-item">Buy Robux</a></li>
              </ul>
            </div>
          </li>
        </ul>
        <div class="xsmall age-bracket-label text-header"><span class="age-bracket-label-username font-caption-header">${esc(username)}: </span>${esc(ageBracket)}</div>
      </div>`
    : `<div class="navbar-right rbx-navbar-right" style="display:flex;align-items:center;gap:8px;padding-top:4px;">
        <a href="/signup" class="btn-growth-sm" style="background:#02b757;color:#fff;padding:5px 14px;border-radius:3px;font-weight:700;font-size:13px;text-decoration:none;" data-i18n="signup">Sign Up</a>
        <a href="/login" class="btn-control-sm" style="background:rgba(255,255,255,0.16);color:#fff;padding:5px 14px;border-radius:3px;font-weight:600;font-size:13px;text-decoration:none;" data-i18n="login">Log In</a>
      </div>`;

  const leftSidebar = loggedIn
    ? `<div id="navigation" class="rbx-left-col gotham-font" data-behavior="left-col">
        <ul>
          <li class="text-lead"><a class="text-nav font-header-2 text-overflow" href="/users/186311650/profile">${esc(username)}</a></li>
          <li class="rbx-divider"></li>
        </ul>
        <div class="rbx-scrollbar" style="overflow-y:auto;max-height:calc(100vh - 96px);">
          <ul class="left-col-list">
            <li><a href="../restored-2019.html" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-home"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_home">${esc(sb.home)}</span></a></li>
            <li><a href="/users/186311650/profile" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-profile"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_profile">${esc(sb.profile)}</span></a></li>
            <li><a href="/my/messages" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-message"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_messages">${esc(sb.messages)}</span><div class="dynamic-width-item align-right"><span class="notification-blue notification">${esc(messagesCount)}</span></div></a></li>
            <li><a href="2017-12-05-friends-haitian.html" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-friends"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_friends">${esc(sb.friends)}</span><div class="dynamic-width-item align-right"><span class="notification-blue notification">${esc(friendsReqCount)}</span></div></a></li>
            <li><a href="/my/avatar" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-charactercustomizer"></span></div><span class="font-header-2 dynamic-width-item" data-i18n="sb_avatar">${esc(sb.avatar)}</span></a></li>
            <li><a href="/users/186311650/inventory" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-inventory"></span></div><span class="font-header-2 dynamic-width-item" data-i18n="sb_inventory">${esc(sb.inventory)}</span></a></li>
            <li><a href="/my/money.aspx" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-trade"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_trade">${esc(sb.trade)}</span></a></li>
            <li><a href="/my/groups" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-group"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_groups">${esc(sb.groups)}</span></a></li>
            ${
              hasForum
                ? `<li><a href="/forum" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-forum"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_forum">${esc(sb.forum)}</span></a></li>`
                : ""
            }
            <li><a href="https://blog.roblox.com" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-blog"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_blog">${esc(sb.blog)}</span></a></li>
            <li><a href="/shop" class="dynamic-overflow-container text-nav"><div><span class="icon-nav-shop"></span></div><span class="font-header-2 dynamic-ellipsis-item" data-i18n="sb_shop">${esc(sb.shop)}</span></a></li>
            <li id="r2019-nav-rplus"><a href="#rplus-panel" data-rplus-panel="1" class="dynamic-overflow-container text-nav"><div><span class="r2019-rplus-navicon"></span></div><span class="font-header-2 dynamic-ellipsis-item">Control Panel</span></a></li>
            <li class="rbx-upgrade-now"><a href="2017-08-29-obc-redeem.html" class="btn-growth-md btn-secondary-md" id="upgrade-now-button" data-i18n="sb_upgrade">${esc(sb.upgrade)}</a></li>
          </ul>
        </div>
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageTitle)}</title>
  <link rel="icon" href="../assets/img/favicon.ico">
  <link rel="stylesheet" href="../assets/css/base-gotham.css">
  <link rel="stylesheet" href="../assets/css/leanbase.css">
  <link rel="stylesheet" href="../assets/css/microfrontends-2019.css">
  <link rel="stylesheet" href="../assets/css/reconstructed-pages.css">
  <link rel="stylesheet" href="../themes/obc-theme-v2.css">
  <link rel="stylesheet" href="../themes/easter-theme-v2.css">
  <link rel="stylesheet" href="../themes/darkblox-theme.css">
  <link rel="stylesheet" href="../themes/rplus/rplus-ui.css">
</head>
<body id="rbx-body" class="rbx-body gotham-font" data-base-prefix="../">
  <div id="wrap" class="wrap no-gutter-ads ${loggedIn ? "logged-in" : "logged-out"}">
    <div id="header" class="navbar-fixed-top rbx-header gotham-font" role="navigation">
      <div class="container-fluid">
        <div class="rbx-navbar-header">
          ${loggedIn ? '<div data-behavior="nav-notification" class="rbx-nav-collapse"><span class="icon-nav-menu"></span></div>' : ""}
          <div class="navbar-header"><a class="navbar-brand" href="../restored-2019.html"><span class="icon-logo"></span><span class="icon-logo-r"></span></a></div>
        </div>
        <ul class="nav rbx-navbar hidden-xs hidden-sm col-md-4 col-lg-3">
          <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/games" data-i18n="nav_games">${esc(navLabels[0])}</a></li>
          <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/catalog" data-i18n="nav_catalog">${esc(navLabels[1])}</a></li>
          <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/develop" data-i18n="nav_develop">${esc(navLabels[2])}</a></li>
          <li class="cursor-pointer"><a class="font-header-2 buy-robux nav-menu-title text-header" href="/upgrades/robux" data-i18n="nav_robux">${esc(navLabels[3])}</a></li>
        </ul>
        <div id="navbar-universal-search" class="navbar-left rbx-navbar-search col-xs-5 col-sm-6 col-md-3" role="search">
          <div class="input-group">
            <input id="navbar-search-input" class="form-control input-field" type="text" placeholder="Search" maxlength="120">
            <div class="input-group-btn"><button id="navbar-search-btn" class="input-addon-btn" type="button"><span class="icon-nav-search"></span></button></div>
          </div>
          <ul data-toggle="dropdown-menu" class="dropdown-menu" role="menu">
            <li class="rbx-navbar-search-option rbx-clickable-li selected"><a class="rbx-navbar-search-anchor" href="/games"><span class="rbx-navbar-search-text">Search "<span class="rbx-navbar-search-string"></span>" in Games</span></a></li>
            <li class="rbx-navbar-search-option rbx-clickable-li"><a class="rbx-navbar-search-anchor" href="/users"><span class="rbx-navbar-search-text">Search "<span class="rbx-navbar-search-string"></span>" in Players</span></a></li>
            <li class="rbx-navbar-search-option rbx-clickable-li"><a class="rbx-navbar-search-anchor" href="/catalog"><span class="rbx-navbar-search-text">Search "<span class="rbx-navbar-search-string"></span>" in Catalog</span></a></li>
          </ul>
        </div>
        ${rightNav}
      </div>
    </div>

    ${leftSidebar}

    <div class="container-main">
      <div class="content" style="max-width:1010px;margin:0 auto;padding:14px 14px 36px;">
        <div class="r2018-archive-banner">
          <div>
            <span class="r2018-archive-pill">Reconstructed ${esc(eraYear)}</span>
            <strong style="margin-left:8px;">${esc(bannerTitle)}</strong>
            <span style="color:#94a3b8;margin-left:8px;">${esc(bannerMeta)}</span>
          </div>
          <div class="r2018-banner-actions">
            ${extraBannerButtons}
            <button type="button" class="r2018-mini-btn" id="btn-toggle-raw">View Raw Ctrl+A Source</button>
            <a class="r2018-mini-btn" href="index.html">All 7 Pages</a>
            <a class="r2018-mini-btn" href="../restored-2019.html">2019 Home</a>
          </div>
        </div>
        <pre class="r2018-raw-drawer" id="raw-source-drawer">${esc(rawSourceText)}</pre>

        ${mainHtml}
      </div>
    </div>

    <footer class="container-footer">
      <div class="footer">
        <ul class="row footer-links">
          <li class="col-4 col-xs-1 footer-link"><a href="#about" class="text-footer-nav">About Us</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#jobs" class="text-footer-nav">Jobs</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#blog" class="text-footer-nav">Blog</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#parents" class="text-footer-nav">Parents</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#help" class="text-footer-nav">Help</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#terms" class="text-footer-nav">Terms</a></li>
          <li class="col-4 col-xs-1 footer-link"><a href="#privacy" class="text-footer-nav">Privacy</a></li>
        </ul>
        <p class="text-footer footer-note">${esc(footerCopyright)}</p>
      </div>
    </footer>
  </div>

  ${chatHtml}

  <!-- Classic 2017-2018 Roblox Player Launch Modal -->
  <div class="r2018-modal-backdrop" id="r2018-launch-modal">
    <div class="r2018-modal-box">
      <img src="../assets/img/6304dfebadecbb3b338a79a6a528936c.svg" alt="Roblox" style="width:86px;height:86px;margin-bottom:12px;">
      <h3 style="margin:0 0 8px;font-weight:700;">Starting Roblox...</h3>
      <p style="font-size:14px;color:#757575;margin:0 0 18px;">You're moments away from getting into the game! (Offline ${esc(eraYear)} archival snapshot reconstructed from Google Search history.)</p>
      <button type="button" class="btn-play-2018" style="height:40px;font-size:15px;" id="btn-close-launch">OK</button>
    </div>
  </div>

  <script src="../assets/js/restored-2019.js"></script>
  <script>
    (function(){
      var rawBtn = document.getElementById("btn-toggle-raw");
      var rawBox = document.getElementById("raw-source-drawer");
      if (rawBtn && rawBox) {
        rawBtn.addEventListener("click", function(){
          var open = rawBox.classList.toggle("open");
          rawBtn.classList.toggle("active", open);
          rawBtn.textContent = open ? "Hide Raw Ctrl+A Source" : "View Raw Ctrl+A Source";
        });
      }
      var modal = document.getElementById("r2018-launch-modal");
      document.querySelectorAll("[data-launch-game]").forEach(function(btn){
        btn.addEventListener("click", function(){ if (modal) modal.classList.add("open"); });
      });
      var closeBtn = document.getElementById("btn-close-launch");
      if (closeBtn && modal) {
        closeBtn.addEventListener("click", function(){ modal.classList.remove("open"); });
        modal.addEventListener("click", function(e){ if (e.target === modal) modal.classList.remove("open"); });
      }
      document.querySelectorAll(".rbx-tab-2018").forEach(function(tab){
        tab.addEventListener("click", function(){
          var target = tab.getAttribute("data-panel");
          document.querySelectorAll(".rbx-tab-2018").forEach(function(t){ t.classList.toggle("active", t === tab); });
          document.querySelectorAll("[data-tab-panel]").forEach(function(p){
            p.style.display = p.getAttribute("data-tab-panel") === target ? "" : "none";
          });
        });
      });
    })();
  </script>
  ${extraScript}
</body>
</html>`;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // =========================================================================
  // PAGE 1: Bee Swarm Simulator (May 16, 2018 13:55:44)
  // =========================================================================
  const beeRaw = `2018-05-16 13:55:44 (phamtheminh2409/Tìm kiếm & google_image_queries.csv row 381, 2,213 chars)
0 wikiepeidia: <13 129 113 By Onett Play 656K+ 175K+ 15K+ About Store Leaderboards Servers Description Update 5/12: - New Bee: Tabby Bee! This limited edition bee was raised by cats. It becomes a better worker as it warms up to you. Available now in the Ticket Tent, goes off sale in 2 weeks! - Badges: Earn badges to obtain tickets and passive bonuses to help you become a more efficient honeymaker! - Bug fixes - Hold the mouse down to auto-click - A new 500 Ticket pack and a double ticket chance pass in the shop Notice: You can purchase the double ticket chance pass in new servers or on the website. Older servers have a bug which doesn't allow you to purchase it in game. Bug notice: Tabby Love's max stacks was accidentally set to 500 instead of 1000. This will be fixed in the upcoming update. --- Follow @OnettDev on Twitter for updates Report bugs to BeeSwarmBugReport For problems with save files & purchases, contact BeeSwarmSupport --- Join "Bee Swarm Simulator Club" to use the Honey Dispenser! https://www.roblox.com/My/Groups.aspx?gid=3982592 Playing 9,986 Visits 70M+ Created 3/23/2018 Updated 5/13/2018 Max Players 5 Genre All Genres Allowed Gear Report Abuse VIP Servers Refresh Create VIP Server Play this game with friends and other people you invite. See all your VIP servers in the Servers tab. Game Badges 1 Million Honey You've achieved the rank of Honey Cadet! Rarity 5.6% (Extreme) Won Yesterday 13988 Won Ever 235470 10 Million Honey You've achieved the rank of Honey Hotshot! Rarity 0.9% (Impossible) Won Yesterday 2218 Won Ever 41408 100 Million Honey You've achieved the rank of Honey Ace! Rarity 0.1% (Impossible) Won Yesterday 133 Won Ever 1311 See More Recommended Games Survive The Disasters 614 Playing Super Hero Life II 274 Playing ROBLOX Library 2018 4 Playing 💕Adopt Me! 💕 3,602 Playing [🎉100k FAVORITES!] Military Warfare Tyc 93 Playing [CODE] Pokemon Fighters EX 708 Playing Attack On Titan: Downfall [PUBLIC TEST B 400 Playing About Us Jobs Blog Parents Help Terms Privacy English ©2018 Roblox Corporation... Chat & Party`;

  const beeRecGames = [
    ["Survive The Disasters", "614 Playing", "survive-disasters"],
    ["Super Hero Life II", "274 Playing", "super-hero-life-2"],
    ["ROBLOX Library 2018", "4 Playing", null],
    ["💕Adopt Me! 💕", "3,602 Playing", "adopt-me"],
    ["[🎉100k FAVORITES!] Military Warfare Tyc", "93 Playing", "military-warfare"],
    ["[CODE] Pokemon Fighters EX", "708 Playing", null],
    ["Attack On Titan: Downfall [PUBLIC TEST B", "400 Playing", null],
  ];

  const beeHtml = renderShell({
    pageTitle: "Bee Swarm Simulator - Roblox (May 16, 2018)",
    eraYear: "May 16, 2018",
    loggedIn: true,
    username: "wikiepeidia",
    ageBracket: "<13",
    robux: "0",
    messagesCount: 129,
    friendsReqCount: 113,
    hasForum: false,
    navLabels: ["Games", "Catalog", "Create", "Robux"],
    bannerTitle: "Bee Swarm Simulator — Tabby Bee Release Week",
    bannerMeta: "2018-05-16 13:55:44 • phamtheminh2409 • 2,213 chars",
    rawSourceText: beeRaw,
    mainHtml: `
      <div class="game-detail-card">
        <div class="game-hero-frame">
          <img src="${gameHeroFor("bee-swarm", "Bee Swarm Simulator", "2018")}" alt="Bee Swarm Simulator">
          <span class="game-hero-badge">May 16, 2018 Snapshot • 70M+ Visits</span>
        </div>
        <div class="game-cta-col">
          <div class="game-title-block">
            <h1>Bee Swarm Simulator</h1>
            <div class="game-creator-line">By <a href="/users/onett">Onett</a></div>
          </div>
          <div>
            <button type="button" class="btn-play-2018" data-launch-game>Play</button>
            <div class="game-social-row">
              <div class="game-fav-box" title="Favorites">
                <span class="game-fav-star">&#9733;</span>
                <span class="game-fav-count">656K+</span>
              </div>
              <div class="game-vote-box">
                <div class="game-vote-counts"><span>&#9650; 175K+</span><span>15K+ &#9660;</span></div>
                <div class="game-vote-bar"><div class="game-vote-fill" style="width:92.1%;"></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="rbx-tabs-2018">
        <button type="button" class="rbx-tab-2018 active" data-panel="about">About</button>
        <button type="button" class="rbx-tab-2018" data-panel="store">Store</button>
        <button type="button" class="rbx-tab-2018" data-panel="leaderboards">Leaderboards</button>
        <button type="button" class="rbx-tab-2018" data-panel="servers">Servers</button>
      </div>

      <div data-tab-panel="about">
        <div class="rbx-section-card">
          <h3>Description</h3>
          <pre class="game-desc-pre">Update 5/12:
- New Bee: Tabby Bee! This limited edition bee was raised by cats. It becomes a better worker as it warms up to you. Available now in the Ticket Tent, goes off sale in 2 weeks!
- Badges: Earn badges to obtain tickets and passive bonuses to help you become a more efficient honeymaker!
- Bug fixes
- Hold the mouse down to auto-click
- A new 500 Ticket pack and a double ticket chance pass in the shop

Notice: You can purchase the double ticket chance pass in new servers or on the website. Older servers have a bug which doesn't allow you to purchase it in game.

Bug notice: Tabby Love's max stacks was accidentally set to 500 instead of 1000. This will be fixed in the upcoming update.

---
Follow @OnettDev on Twitter for updates
Report bugs to BeeSwarmBugReport
For problems with save files &amp; purchases, contact BeeSwarmSupport
---
Join "Bee Swarm Simulator Club" to use the Honey Dispenser!
https://www.roblox.com/My/Groups.aspx?gid=3982592</pre>
          <div class="game-stats-strip">
            <div><div class="game-stat-label">Playing</div><div class="game-stat-val">9,986</div></div>
            <div><div class="game-stat-label">Visits</div><div class="game-stat-val">70M+</div></div>
            <div><div class="game-stat-label">Created</div><div class="game-stat-val">3/23/2018</div></div>
            <div><div class="game-stat-label">Updated</div><div class="game-stat-val">5/13/2018</div></div>
            <div><div class="game-stat-label">Max Players</div><div class="game-stat-val">5</div></div>
            <div><div class="game-stat-label">Genre</div><div class="game-stat-val">All Genres</div></div>
          </div>
          <div class="game-report-row">
            <span style="margin-right:auto;color:#757575;">Allowed Gear: None</span>
            <a href="#report">Report Abuse</a>
          </div>
        </div>

        <div class="rbx-section-card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <h3 style="margin:0;">VIP Servers</h3>
            <button type="button" class="btn-secondary-xs" style="padding:5px 12px;" data-launch-game>Create VIP Server</button>
          </div>
          <p style="margin:0;color:#757575;font-size:13.5px;">Play this game with friends and other people you invite. See all your VIP servers in the Servers tab.</p>
        </div>

        <div class="rbx-section-card">
          <h3>Game Badges</h3>
          <div class="badge-list-2018">
            <div class="badge-row-2018">
              ${badgeImgFor("honey-1m", '<div class="badge-medallion" style="background:linear-gradient(135deg,#f59e0b,#b45309);">1M<br>HONEY</div>')}
              <div>
                <div style="font-size:16px;font-weight:700;">1 Million Honey</div>
                <div style="font-size:13.5px;color:#757575;">You've achieved the rank of Honey Cadet!</div>
              </div>
              <div class="badge-meta-grid">
                <div><div class="m-lbl">Rarity</div><div class="m-val">5.6% (Extreme)</div></div>
                <div><div class="m-lbl">Won Yesterday</div><div class="m-val">13,988</div></div>
                <div><div class="m-lbl">Won Ever</div><div class="m-val">235,470</div></div>
              </div>
            </div>
            <div class="badge-row-2018">
              ${badgeImgFor("honey-10m", '<div class="badge-medallion" style="background:linear-gradient(135deg,#eab308,#92400e);">10M<br>HONEY</div>')}
              <div>
                <div style="font-size:16px;font-weight:700;">10 Million Honey</div>
                <div style="font-size:13.5px;color:#757575;">You've achieved the rank of Honey Hotshot!</div>
              </div>
              <div class="badge-meta-grid">
                <div><div class="m-lbl">Rarity</div><div class="m-val">0.9% (Impossible)</div></div>
                <div><div class="m-lbl">Won Yesterday</div><div class="m-val">2,218</div></div>
                <div><div class="m-lbl">Won Ever</div><div class="m-val">41,408</div></div>
              </div>
            </div>
            <div class="badge-row-2018">
              ${badgeImgFor("honey-100m", '<div class="badge-medallion" style="background:linear-gradient(135deg,#38bdf8,#1d4ed8);">100M<br>HONEY</div>')}
              <div>
                <div style="font-size:16px;font-weight:700;">100 Million Honey</div>
                <div style="font-size:13.5px;color:#757575;">You've achieved the rank of Honey Ace!</div>
              </div>
              <div class="badge-meta-grid">
                <div><div class="m-lbl">Rarity</div><div class="m-val">0.1% (Impossible)</div></div>
                <div><div class="m-lbl">Won Yesterday</div><div class="m-val">133</div></div>
                <div><div class="m-lbl">Won Ever</div><div class="m-val">1,311</div></div>
              </div>
            </div>
          </div>
        </div>

        <div class="rbx-section-card">
          <h3>Recommended Games (May 16, 2018)</h3>
          <div class="rec-games-grid">
            ${beeRecGames
              .map(
                ([title, playing, slug]) => `
              <div class="rec-game-card">
                <div class="rec-game-thumb"><img src="${gameIconFor(slug, title, "2018")}" alt="${esc(title)}"></div>
                <div class="rec-game-title" title="${esc(title)}">${esc(title)}</div>
                <div class="rec-game-playing">${esc(playing)}</div>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <div data-tab-panel="store" style="display:none;" class="rbx-section-card">
        <h3>Store (Mentioned in May 12, 2018 Update)</h3>
        <p class="game-desc-pre">- 500 Ticket Pack (added May 12, 2018)
- Double Ticket Chance Game Pass ("Notice: You can purchase the double ticket chance pass in new servers or on the website.")</p>
      </div>
      <div data-tab-panel="leaderboards" style="display:none;" class="rbx-section-card">
        <h3>Leaderboards</h3>
        <p style="color:#757575;">Classic 2018 Roblox Leaderboards tab (removed by Roblox later in 2018). Not captured in the Ctrl+A paste.</p>
      </div>
      <div data-tab-panel="servers" style="display:none;" class="rbx-section-card">
        <h3>Servers (9,986 Playing • Max Players: 5)</h3>
        <p style="color:#757575;">VIP Servers and live server list were collapsed when the May 16, 2018 Ctrl+A snapshot was copied.</p>
      </div>
    `,
    chatHtml: `
      <div id="chat-container" class="chat chat-container collapsed">
        <div id="chat-main" class="chat-main">
          <div id="chat-header" class="chat-windows-header chat-header">
            <div class="chat-header-label"><span class="font-caption-header chat-header-title">Chat &amp; Party</span></div>
          </div>
          <div id="chat-body" class="chat-body" style="padding:16px;text-align:center;color:#757575;">
            Chat &amp; Party bar was collapsed in the May 16, 2018 Ctrl+A capture. Check the <strong>July 9, 2017</strong> or <strong>Dec 5, 2017</strong> pages for full open Chat &amp; Party rosters!
          </div>
        </div>
      </div>`,
  });
  await fs.writeFile(path.join(OUT_DIR, "2018-05-16-bee-swarm-simulator.html"), beeHtml, "utf8");

  // =========================================================================
  // PAGE 2: Mining Simulator (July 3, 2018 15:45:54 — Bilingual EN / VI)
  // =========================================================================
  const miningRaw = `2018-07-03 15:45:54 (phamtheminh2409/Tìm kiếm & google_image_queries.csv row 391, 2,862 chars)
Games Trò chơi Catalog Mục lục Create Tạo nên Robux Robux Search Sign Up Đăng ký Log In Đăng nhập Previous Trước Next Kế tiếp Mining Simulator Trình mô phỏng khai phá By Runway Rumble Bởi Runway Rumble Play Chơi 1M+Hơn 1 triệu About Trong khoảng Store Cửa hàng Servers Máy chủ Description Sự miêu tả Welcome to Mining Simulator. Chào mừng bạn đến với Trình mô phỏng khai thác mỏ. Team up with your friends, or go on a solo mining expedition to discover rare gems and become rich! ... Developed by @IsaacRBLX and @mommaBom Programmers: @IsaacRBLX @sircfennerRBX Builders: @KrixYaz @NosniyRBLX Graphics: @PumpedRobloxian Music: @BSlickComposer Playing 22,151 Visits 179M+ Created 2/13/2018 Updated 6/28/2018 Max Players 10 Genre All Genres Allowed Gear Report Abuse ... Recommended Games: Doomspire Brickbattle 5,320 | [059] Beyond 1,281 | Animatronics Awakened 32 | The Elevator - Remade 259 | 📚 Miner's Haven 📚 1,267 | Action! (Beta) 318 | Tifany Mayumi's Revenge 3 14`;

  const miningRecGames = [
    ["Doomspire Brickbattle", "5,320 Playing", "5.320 Đang phát", "doomspire"],
    ["[059] Beyond", "1,281 Playing", "1,281 Đang phát", "beyond"],
    ["Animatronics Awakened", "32 Playing", "32 Đang phát", null],
    ["The Elevator - Remade", "259 Playing", "259 Đang phát", "elevator-remade"],
    ["📚 Miner's Haven 📚", "1,267 Playing", "1,267 Đang chơi", "miners-haven"],
    ["Action! (Beta)", "318 Playing", "318 Đang phát", null],
    ["Tifany Mayumi's Revenge 3", "14 Playing", "14 Đang phát", null],
  ];

  const miningHtml = renderShell({
    pageTitle: "Mining Simulator - Roblox (July 3, 2018)",
    eraYear: "July 3, 2018",
    loggedIn: false,
    navLabels: ["Games", "Catalog", "Create", "Robux"],
    bannerTitle: "Mining Simulator — Logged-Out 2018 Snapshot",
    bannerMeta: "2018-07-03 15:45:54 • phamtheminh2409 • 2,862 chars (EN/VI Chrome Translate)",
    extraBannerButtons: '<button type="button" class="r2018-mini-btn" id="btn-toggle-vi">Switch to Chrome-Translate VI</button>',
    rawSourceText: miningRaw,
    mainHtml: `
      <div class="game-detail-card">
        <div class="game-hero-frame">
          <img src="${gameHeroFor("mining-sim", "Mining Simulator", "2018")}" alt="Mining Simulator">
          <span class="game-hero-badge">July 3, 2018 Snapshot • 179M+ Visits</span>
        </div>
        <div class="game-cta-col">
          <div class="game-title-block">
            <h1 data-en="Mining Simulator" data-vi="Trình mô phỏng khai phá">Mining Simulator</h1>
            <div class="game-creator-line"><span data-en="By" data-vi="Bởi">By</span> <a href="/groups/runway-rumble">Runway Rumble</a></div>
          </div>
          <div>
            <button type="button" class="btn-play-2018" data-launch-game data-en="Play" data-vi="Chơi">Play</button>
            <div class="game-social-row">
              <div class="game-fav-box">
                <span class="game-fav-star">&#9733;</span>
                <span class="game-fav-count" data-en="1M+" data-vi="Hơn 1 triệu">1M+</span>
              </div>
              <div class="game-vote-box">
                <div class="game-vote-counts"><span>93% Positive (2018)</span><span>Logged-out view</span></div>
                <div class="game-vote-bar"><div class="game-vote-fill" style="width:93%;"></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="rbx-tabs-2018">
        <button type="button" class="rbx-tab-2018 active" data-panel="about" data-en="About" data-vi="Trong khoảng">About</button>
        <button type="button" class="rbx-tab-2018" data-panel="store" data-en="Store" data-vi="Cửa hàng">Store</button>
        <button type="button" class="rbx-tab-2018" data-panel="servers" data-en="Servers" data-vi="Máy chủ">Servers</button>
      </div>

      <div data-tab-panel="about">
        <div class="rbx-section-card">
          <h3 data-en="Description" data-vi="Sự miêu tả">Description</h3>
          <pre class="game-desc-pre" id="mining-desc-en">Welcome to Mining Simulator.
Team up with your friends, or go on a solo mining expedition to discover rare gems and become rich!
Upgrade your tools, unlock rare hats, and hatch adorable pets to help you on your journey to becoming the richest miner!

Developed by @IsaacRBLX and @mommaBom
Programmers:
@IsaacRBLX
@sircfennerRBX

Builders:
@KrixYaz
@NosniyRBLX

Graphics: @PumpedRobloxian
Music: @BSlickComposer</pre>
          <pre class="game-desc-pre" id="mining-desc-vi" style="display:none;">Chào mừng bạn đến với Trình mô phỏng khai thác mỏ.
Phối hợp với bạn bè của bạn hoặc tham gia một chuyến thám hiểm khai thác để khám phá những viên đá quý hiếm và trở nên giàu có!
Nâng cấp các công cụ của bạn, mở khóa những chiếc mũ hiếm hoi và nở những con vật cưng đáng yêu để giúp bạn trên hành trình trở thành thợ mỏ giàu nhất!

Được phát triển bởi @IsaacRBLX và @mommaBom
Lập trình viên: @IsaacRBLX, @sircfennerRBX
Nhà xây dựng: @KrixYaz, @NosniyRBLX
Đồ họa: @PumpedRobloxian
Âm nhạc: @BSlickComposer</pre>
          <div class="game-stats-strip">
            <div><div class="game-stat-label" data-en="Playing" data-vi="Đang chơi">Playing</div><div class="game-stat-val">22,151</div></div>
            <div><div class="game-stat-label" data-en="Visits" data-vi="Lượt truy cập">Visits</div><div class="game-stat-val" data-en="179M+" data-vi="Trên 179 triệu">179M+</div></div>
            <div><div class="game-stat-label" data-en="Created" data-vi="Tạo">Created</div><div class="game-stat-val">2/13/2018</div></div>
            <div><div class="game-stat-label" data-en="Updated" data-vi="Đã cập nhật">Updated</div><div class="game-stat-val">6/28/2018</div></div>
            <div><div class="game-stat-label" data-en="Max Players" data-vi="Người chơi tối đa">Max Players</div><div class="game-stat-val">10</div></div>
            <div><div class="game-stat-label" data-en="Genre" data-vi="Thể loại">Genre</div><div class="game-stat-val" data-en="All Genres" data-vi="Tất cả các thể loại">All Genres</div></div>
          </div>
          <div class="game-report-row">
            <span style="margin-right:auto;color:#757575;" data-en="Allowed Gear: None" data-vi="Bánh răng được phép: Không">Allowed Gear: None</span>
            <a href="#report" data-en="Report Abuse" data-vi="Báo cáo lạm dụng">Report Abuse</a>
          </div>
        </div>

        <div class="rbx-section-card">
          <h3 data-en="VIP Servers" data-vi="Máy chủ VIP">VIP Servers</h3>
          <p style="margin:0;color:#757575;font-size:13.5px;" data-en="Play this game with friends and other people you invite. See all your VIP servers in the Servers tab." data-vi="Chơi trò chơi này với bạn bè và những người khác mà bạn mời. Xem tất cả các máy chủ VIP của bạn trong tab Máy chủ.">Play this game with friends and other people you invite. See all your VIP servers in the Servers tab.</p>
        </div>

        <div class="rbx-section-card">
          <h3 data-en="Recommended Games (July 3, 2018)" data-vi="Trò chơi được đề xuất (3/7/2018)">Recommended Games (July 3, 2018)</h3>
          <div class="rec-games-grid">
            ${miningRecGames
              .map(
                ([title, pEn, pVi, slug]) => `
              <div class="rec-game-card">
                <div class="rec-game-thumb"><img src="${gameIconFor(slug, title, "2018")}" alt="${esc(title)}"></div>
                <div class="rec-game-title" title="${esc(title)}">${esc(title)}</div>
                <div class="rec-game-playing" data-en="${esc(pEn)}" data-vi="${esc(pVi)}">${esc(pEn)}</div>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>
      <div data-tab-panel="store" style="display:none;" class="rbx-section-card"><h3>Store</h3><p style="color:#757575;">Store tab was not expanded in the July 3, 2018 Ctrl+A snapshot.</p></div>
      <div data-tab-panel="servers" style="display:none;" class="rbx-section-card"><h3>Servers (22,151 Playing)</h3><p style="color:#757575;">Servers tab was not expanded in the July 3, 2018 Ctrl+A snapshot.</p></div>
    `,
    extraScript: `<script>
      (function(){
        var vi = false;
        var btn = document.getElementById("btn-toggle-vi");
        if (!btn) return;
        btn.addEventListener("click", function(){
          vi = !vi;
          btn.classList.toggle("active", vi);
          btn.textContent = vi ? "Switch to Clean English" : "Switch to Chrome-Translate VI";
          document.querySelectorAll("[data-en][data-vi]").forEach(function(el){
            el.textContent = vi ? el.getAttribute("data-vi") : el.getAttribute("data-en");
          });
          document.getElementById("mining-desc-en").style.display = vi ? "none" : "";
          document.getElementById("mining-desc-vi").style.display = vi ? "" : "none";
        });
      })();
    </script>`,
  });
  await fs.writeFile(path.join(OUT_DIR, "2018-07-03-mining-simulator.html"), miningHtml, "utf8");

  // =========================================================================
  // PAGE 3: July 9, 2017 Roblox Promo Codes + Full Chat & Party (~185 Friends!)
  // =========================================================================
  const promoRaw = `2017-07-09 17:36:22 (phamtheminh2409/Tìm kiếm & google_search_queries.csv row 1674, 4,231 chars)
Trò chơi mục lục phát triển ROBUX Search 0 wikiepeidia: <13 wikiepeidia nhà hồ sơ Tin nhắn 119 bạn bè 2 Avatar hàng tồn kho buôn bán nhóm Diễn đàn Blog cửa hàng nâng cấp ngay sự kiện Đổi ROBLOX Khuyến mãi Làm thế nào để sử dụng Bạn nhận được một Có ROBLOX mã khuyến mại từ một trong nhiều sự kiện của chúng tôi hoặc cung cấp cho-aways? Đây là nơi để khẳng định hàng hóa của bạn. Nhập mã khuyến mại trong phần bên phải. mã khuyến mại có thể hết hạn, hoặc chỉ hoạt động trong một khoảng thời gian ngắn. Nhập mã của bạn: 66555667676 chuộc lại ... 2017 © ROBLOX Corporation ... Trò chuyện & Đảng1 ...`;

  const jul2017Recent = [
    { name: "ZOMBIE_Piller", ts: "", msg: "" },
    { name: "25aavila16576", ts: "Jul 4", msg: "..." },
    { name: "COLLECTSTARLING1987", ts: "", msg: "" },
    { name: "Zappel_NL", ts: "", msg: "" },
    { name: "GirlOnAHotday", ts: "", msg: "" },
    { name: "singlemingle0724", ts: "", msg: "" },
    { name: "ryanjones1010", ts: "", msg: "" },
    { name: "Olaf17325", ts: "", msg: "" },
    { name: "MrD00MSllayer", ts: "Jun 5", msg: "U playin somethin?" },
    { name: "jokubasirdo", ts: "", msg: "" },
    { name: "sharksaur", ts: "", msg: "" },
    { name: "Dark_PixzieAnnalise", ts: "", msg: "" },
    { name: "Chris55452", ts: "", msg: "" },
    { name: "lizford17", ts: "", msg: "" },
    { name: "SAFSHAH1", ts: "", msg: "" },
    { name: "JereZion", ts: "", msg: "" },
    { name: "ahmadsb", ts: "", msg: "" },
    { name: "ahmadsb, ChesterJaredBarbon, denis0680, MarshmallowLive68493, Mertcawumut", ts: "", msg: "Group Chat" },
    { name: "MarshmallowLive68493", ts: "", msg: "" },
  ];

  const jul2017Online = ["Amendoza77", "AwareMargrita", "GeorgeDash27", "Karmila2007", "shena012", "UAPTAiN"];
  const jul2017InGame = [
    "angeldvillarreal", "dasto12", "diego19873", "kennns", "kio00087",
    "LunaGreenGamer3305", "maxzilla5", "Mertcawumut", "riebandt", "UnicornNiinja", "witheredfoxy2099",
  ];
  const jul2017Offline = [
    "030.038","1m1m0","34kas","808kaden","a5359","A7_lov","aa12q","abner163547br","accevebdgdbdbdb","ace11521",
    "achentkill","aeiou09090909","alex27276","amizzd","amorit","arahai1","arenafael","AroloxX","AshtonGamerROBLOX500",
    "AutumnQueen17","AwsomeManPlaysRobl1","balumc3","Baruny","Bibibandi","bmetmenn","Bolandknows","born2ride360",
    "bosstron8383","Botgamer0713","brad_taitano","BrielleandEmmabff","BRYANMENDEZ321000","cesarbpliego","Chaolover1234",
    "ChesterJaredBarbon","chicomiko200","clentso12234","ClickMe3108e436","clowmman1234","cookiecrunching","CoolDeacon7",
    "cosmin192012","CravenChutikan","CreperBoladao","cutegirlbff4343","CutePuppy1252010","Danbuscus250","Danita774",
    "dawgtennies2018","denis0680","DevilRex123","DisillusionedKangmj","dronubas123456","eeveegril1","elenuellcars",
    "EMilianoprogamer9","FischgamerLPOrginal","FYUERFH8UHFUVFFG","GDBack","Gitler_Adolf","GleamingSpongeBobq","gosth81",
    "hassmas993","hiepdaga","hkinh","hrjfjvxbgcbi","hugo18904","HurriedKenjisim3161","hyyyyyyyyyyeeeerrrrr",
    "IMINLUVWITHEC0C0","infinituscafe","jacobdesel","Jaisland1","jamesdeathkill","jeriah20o","jeromehawthorne123",
    "jillisketjouw","jimjom1234","joseph103847","jumbledsammy1930","kittykitt21","kiyarah12","kizipoke","kubabuba23",
    "KurbisgamerlpOrginal","kurtgabriel0426","kusita28","lan027","latifpro32","leadingkiller","LeagueOFLendsfaker",
    "LilRodneyThe4Thhh","little_kyi","littlemissswagger415","loopy2354","lukitadbr","markreyes0","MGApraditama",
    "michaelsan223","Millycat12342007","MNDJ98","nikitaterefgdd","Oranglina","PadlePop1","PanvaYT","patriotsand_giants",
    "peach2070","pegac","PerfectBryc","phoutthasone2004","PRGHOST333","prinsesskgb1","prorok6477","ptdat342016",
    "Qocari21","quangkhang123","ReadMyDesc1187e294","ReadMyDesc4292z54","ReadMyDesc4339e326","ReadMyDesc584e153",
    "ReadMyDesc756w426","ReadMyProfile_YiNdJr","Rodjoo_23","rollersam010","rqweqw1212","rtyuiopasdfghjklzxm",
    "ryuwin007","skizztv1244","skortyshoy","SmolFrisk","soccerboy_2145","sparklystar606","stepanie_10","STLegacy",
    "SuperCoolfoxyboy1987","swichkid","Taylor_Swift777","TERRIAN550","test_user1236","TheCriminalCat1","themikelgaming",
    "thetennisman","thien_natsum","TimeForTimeMaster","Tobyisawesom","Tomasito2611","Tomaszxx","totolili","Tstan20049",
    "TwixBandits555","undertalefan12334567","UnderZone99","vecytori","vhux","WuShuang","XBUBBLEX12","XxdragondimondxX",
    "XxKillerMachineXxs","Yancheek","YaserNiazi16","Yautjamurderer","zalemsa","zimortalbears123","ZODAZAZO1234","zyboneq",
  ];

  function renderChatRow(name, status, ts = "", msg = "") {
    const dotCls = status === "ingame" ? "ingame" : status === "online" ? "online" : "offline";
    const statusLabel = status === "ingame" ? "In Game" : status === "online" ? "Online" : msg || "Offline";
    return `<li class="chat-friend">
      <div class="chat-friend-container">
        <div class="avatar avatar-headshot-sm card-plain chat-friend-avatar">
          <img class="avatar-card-image" src="${avatarFor(name)}" alt="${esc(name)}">
          <span class="r2017-dot ${dotCls}" title="${esc(statusLabel)}"></span>
        </div>
        <div class="chat-friend-info">
          <div class="chat-friend-info-top">
            <span class="chat-friend-name">${esc(name)}</span>
            ${ts ? `<span class="chat-brief-timestamp">${esc(ts)}</span>` : ""}
          </div>
          <div class="chat-friend-message">${esc(msg || statusLabel)}</div>
        </div>
      </div>
    </li>`;
  }

  const promoChatHtml = `
    <div id="chat-container" class="chat chat-container">
      <div id="chat-main" class="chat-main">
        <div id="chat-header" class="chat-windows-header chat-header">
          <div class="chat-header-label"><span class="font-caption-header chat-header-title" data-en="Chat &amp; Party" data-vi="Trò chuyện &amp; Đảng">Chat &amp; Party</span></div>
          <div class="chat-header-action"><span class="xsmall notification-red notification">1</span></div>
        </div>
        <div id="chat-body" class="chat-body">
          <div class="border-bottom chat-search"><input placeholder="Search 190+ July 2017 friends..." class="small input-field chat-search-input"></div>
          <div id="chat-friend-list" class="rbx-scrollbar chat-friend-list">
            <ul id="chat-friends" class="chat-friends">
              <li class="r2017-chat-section-hdr">Recent Chats (${jul2017Recent.length})</li>
              ${jul2017Recent.map((r) => renderChatRow(r.name, "offline", r.ts, r.msg || "Recent chat")).join("")}
              <li class="r2017-chat-section-hdr">In Game — July 9, 2017 (${jul2017InGame.length})</li>
              ${jul2017InGame.map((n) => renderChatRow(n, "ingame", "", "In Game")).join("")}
              <li class="r2017-chat-section-hdr">Online — July 9, 2017 (${jul2017Online.length})</li>
              ${jul2017Online.map((n) => renderChatRow(n, "online", "", "Online")).join("")}
              <li class="r2017-chat-section-hdr">Offline — July 9, 2017 (${jul2017Offline.length})</li>
              ${jul2017Offline.map((n) => renderChatRow(n, "offline", "", "Offline")).join("")}
            </ul>
          </div>
        </div>
      </div>
    </div>`;

  const promoHtml = renderShell({
    pageTitle: "Redeem ROBLOX Promotions - Roblox (July 9, 2017)",
    eraYear: "July 9, 2017",
    loggedIn: true,
    username: "wikiepeidia",
    ageBracket: "<13",
    robux: "0",
    messagesCount: 119,
    friendsReqCount: 2,
    hasForum: true,
    navLabels: ["Games", "Catalog", "Develop", "ROBUX"],
    bannerTitle: "2017 Promo Codes + Full July 9, 2017 Chat & Party (190+ Friends!)",
    bannerMeta: "2017-07-09 17:36:22 • phamtheminh2409 • 4,231 chars",
    extraBannerButtons: '<button type="button" class="r2018-mini-btn" id="btn-promo-vi">Original VI Translate</button>',
    rawSourceText: promoRaw,
    footerCopyright: "2017 © ROBLOX Corporation. ROBLOX, the ROBLOX logo, Robux, Bloxy, and Powering Imagination are among our registered and unregistered trademarks in the U.S. and other countries.",
    chatHtml: promoChatHtml,
    mainHtml: `
      <div class="rbx-section-card">
        <h1 style="margin:0 0 16px;font-size:28px;font-weight:700;" data-en="Redeem ROBLOX Promotions" data-vi="Đổi ROBLOX Khuyến mãi">Redeem ROBLOX Promotions</h1>
        <div class="promo-grid">
          <div>
            <h3 data-en="How to Use" data-vi="Làm thế nào để sử dụng">How to Use</h3>
            <p style="font-size:14px;line-height:1.6;color:#393b3d;"
               data-en="Have you received a ROBLOX promo code from one of our many events or giveaways? This is the place to claim your goods. Enter the promo code in the section to the right. Promo codes may expire, or only be active for a short period of time."
               data-vi="Bạn nhận được một Có ROBLOX mã khuyến mại từ một trong nhiều sự kiện của chúng tôi hoặc cung cấp cho-aways? Đây là nơi để khẳng định hàng hóa của bạn. Nhập mã khuyến mại trong phần bên phải. mã khuyến mại có thể hết hạn, hoặc chỉ hoạt động trong một khoảng thời gian ngắn.">
               Have you received a ROBLOX promo code from one of our many events or giveaways? This is the place to claim your goods. Enter the promo code in the section to the right. Promo codes may expire, or only be active for a short period of time.
            </p>
          </div>
          <div>
            <h3 data-en="Enter Your Code:" data-vi="Nhập mã của bạn:">Enter Your Code:</h3>
            <div class="promo-input-row">
              <input id="promo-code-input" type="text" value="66555667676" aria-label="Promo code">
              <button type="button" id="btn-redeem-promo" data-en="Redeem" data-vi="chuộc lại">Redeem</button>
            </div>
            <div id="promo-status" class="promo-status-box"></div>
          </div>
        </div>
      </div>

      <div class="rbx-section-card">
        <h3>July 9, 2017 Live Activity Captured in Your Open Chat &amp; Party Dock</h3>
        <p style="font-size:13.5px;color:#757575;margin:0 0 12px;">
          Because your <strong>Chat &amp; Party</strong> panel was open when you pressed Ctrl+A on July 9, 2017, Google saved all <strong>${jul2017Recent.length}</strong> recent chat entries, <strong>${jul2017InGame.length}</strong> friends playing in-game right then, <strong>${jul2017Online.length}</strong> online on website, and <strong>${jul2017Offline.length}</strong> offline friends! Browse &amp; search them all in the bottom-right dock.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:12.5px;">
          <span style="background:#e6fff1;color:#017a3a;padding:4px 10px;border-radius:999px;font-weight:700;">In Game (${jul2017InGame.length}): ${esc(jul2017InGame.join(", "))}</span>
          <span style="background:#e6f6ff;color:#0074bd;padding:4px 10px;border-radius:999px;font-weight:700;">Online (${jul2017Online.length}): ${esc(jul2017Online.join(", "))}</span>
        </div>
      </div>
    `,
    extraScript: `<script>
      (function(){
        var btn = document.getElementById("btn-redeem-promo");
        var inp = document.getElementById("promo-code-input");
        var box = document.getElementById("promo-status");
        if (btn && inp && box) {
          btn.addEventListener("click", function(){
            var code = inp.value.trim();
            box.classList.add("show");
            if (code === "66555667676") {
              box.style.background = "#fee2e2";
              box.style.color = "#991b1b";
              box.textContent = "Invalid Promo Code: '66555667676' — haha, 2017 you really tried typing random digits into roblox.com/promocodes!";
            } else if (/tweetroblox|spidercola/i.test(code)) {
              box.style.background = "#dcfce7";
              box.style.color = "#166534";
              box.textContent = "Promo code successfully redeemed! (Classic 2017 Bird Says / Spider Cola)";
            } else {
              box.style.background = "#fee2e2";
              box.style.color = "#991b1b";
              box.textContent = "Invalid Promo Code (offline July 9, 2017 snapshot).";
            }
          });
        }
        var vi = false;
        var vBtn = document.getElementById("btn-promo-vi");
        if (vBtn) {
          vBtn.addEventListener("click", function(){
            vi = !vi;
            vBtn.classList.toggle("active", vi);
            vBtn.textContent = vi ? "Clean 2017 English" : "Original VI Translate";
            document.querySelectorAll("[data-en][data-vi]").forEach(function(el){
              el.textContent = vi ? el.getAttribute("data-vi") : el.getAttribute("data-en");
            });
          });
        }
      })();
    </script>`,
  });
  await fs.writeFile(path.join(OUT_DIR, "2017-07-09-promocodes.html"), promoHtml, "utf8");

  // =========================================================================
  // PAGE 4: Dec 5, 2017 Friends / Following Page (Haitian Creole + English!)
  // =========================================================================
  const haitianRaw = `2017-12-05 17:56:31 (dtichoai/Search & google_search_queries.csv row 18661, 1,600 chars)
JwètKatalògDevlopeRobux Search 0 wikiepeidia: <13 123 67 zanmi kache la Zanmi Apre sa Disip yo Patnè () 0XproGamer0 Offline Ayeitsjosh10 Offline bozz1265 Offline CrazyRafy Offline Cringley Offline Danny1288 Offline DylanTheHyper Offline Jordy240797 Offline JustKiddingMC Offline MonkeyVsRoblocks Offline NBZ16 Offline OfficialDfield Offline PipSquink Offline Pokediger1 Offline SeeDank Offline TwistedPandora Offline zacrichey Offline Zyleak Offline Sou nou Travay Blog Paran Èd Regleman Privacy © 2017 Roblox Corporation... Chat & Pati1 maxzilla5 Nov 11 s | AlucardUnicorn007, kcjoshuamarie, maxzilla5, thaikg350 Jan 10 hi | luuk123123123123 Nov 10 sd | COLLECTSTARLING1987, HankTheSkeleton, kio00087, maxzilla5, TimeForTimeMaster | XxKillerMachineXxs Oct 14 SISISI | ekip la Oct 22 sa ki sa mwen vle di | jailbreak Oct 8 bye | Ki jan yo fè Oct 8 uhhh | dòmi | ale builderman Aug 10 xd | kizipoke | ale roblox 5 septanm DARN | ZOMBIE_Piller | 25aavila16576 Apr 4 ... | MrD00MSllayer Jun 5 U playin somethin?`;

  const decFollowing = [
    "0XproGamer0", "Ayeitsjosh10", "bozz1265", "CrazyRafy", "Cringley", "Danny1288",
    "DylanTheHyper", "Jordy240797", "JustKiddingMC", "MonkeyVsRoblocks", "NBZ16", "OfficialDfield",
    "PipSquink", "Pokediger1", "SeeDank", "TwistedPandora", "zacrichey", "Zyleak",
  ];

  const decChats = [
    { name: "maxzilla5", ts: "Nov 11", msg: "s" },
    { name: "AlucardUnicorn007, kcjoshuamarie, maxzilla5, thaikg350", ts: "Jan 10", msg: "hi" },
    { name: "luuk123123123123", ts: "Nov 10", msg: "sd" },
    { name: "COLLECTSTARLING1987, HankTheSkeleton, kio00087, maxzilla5, TimeForTimeMaster", ts: "", msg: "Group Chat" },
    { name: "XxKillerMachineXxs", ts: "Oct 14", msg: "SISISI" },
    { name: "the squad (ekip la)", ts: "Oct 22", msg: "what I mean (sa ki sa mwen vle di)" },
    { name: "jailbreak", ts: "Oct 8", msg: "bye" },
    { name: "how to make (Ki jan yo fè)", ts: "Oct 8", msg: "uhhh" },
    { name: "go builderman (ale builderman)", ts: "Aug 10", msg: "xd" },
    { name: "kizipoke", ts: "", msg: "" },
    { name: "go roblox (ale roblox)", ts: "Sep 5", msg: "DARN" },
    { name: "ZOMBIE_Piller", ts: "", msg: "" },
    { name: "25aavila16576", ts: "Apr 4", msg: "..." },
    { name: "MrD00MSllayer", ts: "Jun 5", msg: "U playin somethin?" },
  ];

  const decChatHtml = `
    <div id="chat-container" class="chat chat-container">
      <div id="chat-main" class="chat-main">
        <div id="chat-header" class="chat-windows-header chat-header">
          <div class="chat-header-label"><span class="font-caption-header chat-header-title" data-ht="Chat &amp; Pati" data-en="Chat &amp; Party">Chat &amp; Pati</span></div>
          <div class="chat-header-action"><span class="xsmall notification-red notification">1</span></div>
        </div>
        <div id="chat-body" class="chat-body">
          <div class="border-bottom chat-search"><input placeholder="Search Dec 2017 chats..." class="small input-field chat-search-input"></div>
          <div id="chat-friend-list" class="rbx-scrollbar chat-friend-list">
            <ul id="chat-friends" class="chat-friends">
              ${decChats.map((c) => renderChatRow(c.name, "offline", c.ts, c.msg || "2017 chat")).join("")}
            </ul>
          </div>
        </div>
      </div>
    </div>`;

  const haitianHtml = renderShell({
    pageTitle: "My Friends (Haitian Creole) - Roblox (Dec 5, 2017)",
    eraYear: "Dec 5, 2017",
    loggedIn: true,
    username: "wikiepeidia",
    ageBracket: "<13",
    robux: "0",
    messagesCount: 123,
    friendsReqCount: 67,
    hasForum: true,
    navLabels: ["Jwèt", "Katalòg", "Devlope", "Robux"],
    bannerTitle: "Dec 5, 2017 Following Page — Accidental Haitian Creole Translate!",
    bannerMeta: "2017-12-05 17:56:31 • dtichoai • 1,600 chars • 18 Following + 14 Chats",
    extraBannerButtons: '<button type="button" class="r2018-mini-btn" id="btn-ht-en">Translate Haitian Creole &rarr; English</button>',
    rawSourceText: haitianRaw,
    footerCopyright: "© 2017 Roblox Corporation. Roblox, logo Roblox, Robux, Bloxy, ak imajinasyon Imajinasyon se pami nou anrejistre ak anrejistre mak nan peyi Etazini ak lòt peyi yo.",
    chatHtml: decChatHtml,
    mainHtml: `
      <div class="rbx-section-card" style="padding-bottom:10px;">
        <h1 style="margin:0 0 12px;font-size:26px;font-weight:700;" data-ht="Zanmi mwen yo" data-en="My Friends">Zanmi mwen yo</h1>
        <div class="rbx-tabs-2018" style="box-shadow:none;border-bottom:1px solid #e3e3e3;margin-bottom:0;">
          <button type="button" class="rbx-tab-2018" data-panel="following" data-ht="Zanmi" data-en="Friends">Zanmi</button>
          <button type="button" class="rbx-tab-2018 active" data-panel="following" data-ht="Apre sa (18)" data-en="Following (18)">Apre sa (18)</button>
          <button type="button" class="rbx-tab-2018" data-panel="following" data-ht="Disip yo" data-en="Followers">Disip yo</button>
          <button type="button" class="rbx-tab-2018" data-panel="following" data-ht="Patnè (67)" data-en="Friend Requests (67)">Patnè (67)</button>
        </div>
      </div>

      <div class="friends-cards-grid">
        ${decFollowing
          .map(
            (u) => `
          <div class="friend-card-2017">
            <img src="${avatarFor(u)}" alt="${esc(u)}">
            <div>
              <div class="f-name">${esc(u)}</div>
              <div class="f-status">Offline</div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `,
    extraScript: `<script>
      (function(){
        var en = false;
        var btn = document.getElementById("btn-ht-en");
        if (!btn) return;
        var navMap = {
          nav_games: ["Jwèt", "Games"],
          nav_catalog: ["Katalòg", "Catalog"],
          nav_develop: ["Devlope", "Develop"],
          nav_robux: ["Robux", "Robux"]
        };
        btn.addEventListener("click", function(){
          en = !en;
          btn.classList.toggle("active", en);
          btn.textContent = en ? "Restore Original Haitian Creole" : "Translate Haitian Creole → English";
          document.querySelectorAll("[data-ht][data-en]").forEach(function(el){
            el.textContent = en ? el.getAttribute("data-en") : el.getAttribute("data-ht");
          });
          Object.keys(navMap).forEach(function(k){
            var el = document.querySelector('[data-i18n="' + k + '"]');
            if (el) el.textContent = navMap[k][en ? 1 : 0];
          });
        });
      })();
    </script>`,
  });
  await fs.writeFile(path.join(OUT_DIR, "2017-12-05-friends-haitian.html"), haitianHtml, "utf8");

  // =========================================================================
  // PAGE 5: SFS Flight Simulator v2.7.9 (July 10, 2017 09:15:23)
  // =========================================================================
  const sfsRaw = `2017-07-10 09:15:23 (phamtheminh2409/Tìm kiếm & google_search_queries.csv row 1684, 1,202 chars)
charset="UTF-8"> name="viewport" content="width=device-width, initial-scale=1"> name="author" content="Roblox Corporation"> name="description" content="Check out SFS Flight Simulator. It’s one of the millions of unique, user-generated 3D experiences created on Roblox. Welcome to SFS Flight Simulator! Update Log: - Steering bug fixed. - The Learjet 45 spawn has been fixed. Please check your Game Version is 2.7.9 - The Boeing 787 Dreamliner has been added to the game! - The Airbus A321neo has been added to the game! Discord Server Invite: sshedhX Our fan group is here: https://www.roblox.com/My/Groups.aspx?gid=3083863 If there is an unruly player in your server, use "kick [player's name]" to vote to kick them! Thanks for playing! In-Game Administrators: MadAboutPlanes, james8tg In-Game Moderators: Hypetastical, zac2524, Jokexruthless1, ollie737800 Credits: Scallbob22: Aircraft - Airports - Menu GUIs - Scripts james8tg: Anti-Exploit System - AI Traffic MadAboutPlanes: Easter Egg Islands - Admin Aircraft yrrebRBLX: Original Basic Aircraft Models All trademarks and copyrights in this game are owned by their respective owners."> Games Catalog Develop ROBUX Search 0 0 wikiepeidia: <13 119 2`;

  const sfsHtml = renderShell({
    pageTitle: "SFS Flight Simulator - Roblox (July 10, 2017)",
    eraYear: "July 10, 2017",
    loggedIn: true,
    username: "wikiepeidia",
    ageBracket: "<13",
    robux: "0",
    messagesCount: 119,
    friendsReqCount: 2,
    hasForum: true,
    navLabels: ["Games", "Catalog", "Develop", "ROBUX"],
    bannerTitle: "SFS Flight Simulator v2.7.9 — Raw HTML / Inspect Element Paste",
    bannerMeta: "2017-07-10 09:15:23 • phamtheminh2409 • 1,202 chars",
    rawSourceText: sfsRaw,
    footerCopyright: "©2017 Roblox Corporation. Roblox, the Roblox logo, Robux, Bloxy, and Powering Imagination are among our registered and unregistered trademarks in the U.S. and other countries.",
    mainHtml: `
      <div class="game-detail-card">
        <div class="game-hero-frame">
          <img src="${gameIconFor("sfs-flight", "SFS Flight Simulator v2.7.9", "2017")}" alt="SFS Flight Simulator" style="object-fit:contain;background:#0c2340;">
          <span class="game-hero-badge">July 10, 2017 Snapshot • Version 2.7.9</span>
        </div>
        <div class="game-cta-col">
          <div class="game-title-block">
            <h1>SFS Flight Simulator</h1>
            <div class="game-creator-line">By <a href="/users/scallbob22">Scallbob22</a></div>
          </div>
          <div>
            <button type="button" class="btn-play-2018" data-launch-game>Play</button>
            <div class="game-social-row">
              <div class="game-fav-box">
                <span class="game-fav-star">&#9733;</span>
                <span class="game-fav-count">2017</span>
              </div>
              <div class="game-vote-box">
                <div class="game-vote-counts"><span>Recovered from &lt;meta name="description"&gt;</span></div>
                <div class="game-vote-bar"><div class="game-vote-fill" style="width:88%;"></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="rbx-section-card">
        <h3>Description (Game Version 2.7.9 — July 10, 2017)</h3>
        <pre class="game-desc-pre">Welcome to SFS Flight Simulator!

Update Log:
- Steering bug fixed.
- The Learjet 45 spawn has been fixed. Please check your Game Version is 2.7.9
- The Boeing 787 Dreamliner has been added to the game!
- The Airbus A321neo has been added to the game!

Discord Server Invite: sshedhX
Our fan group is here: https://www.roblox.com/My/Groups.aspx?gid=3083863

If there is an unruly player in your server, use "kick [player's name]" to vote to kick them!
Thanks for playing!

In-Game Administrators: MadAboutPlanes, james8tg
In-Game Moderators: Hypetastical, zac2524, Jokexruthless1, ollie737800

Credits:
Scallbob22: Aircraft - Airports - Menu GUIs - Scripts
james8tg: Anti-Exploit System - AI Traffic
MadAboutPlanes: Easter Egg Islands - Admin Aircraft
yrrebRBLX: Original Basic Aircraft Models

All trademarks and copyrights in this game are owned by their respective owners.</pre>
      </div>
    `,
  });
  await fs.writeFile(path.join(OUT_DIR, "2017-07-10-sfs-flight-simulator.html"), sfsHtml, "utf8");

  // =========================================================================
  // PAGE 6: Aug 29, 2017 OBC Redeem Credit ($129.95) + Lifetime + DOSarrest 502
  // =========================================================================
  const obcRaw = `1) 2017-08-29 16:45:53 (phamtheminh2409/google_search_queries.csv row 1931):
Trade Groups Forum Blog Shop Control Panel Upgrade Now Redeem Credit Outrageous Builders Club Annually Renews On: 8/29/2018 $129.95 You are buying a recurring Builders Club product with ROBLOX credit. Your credit balance will be charged every renewal period.

2) 2017-07-10 10:55:53 (phamtheminh2409/google_image_queries.csv row 301):
Outrageous Builders Club Lifetime Renews On: Never! Add Extra ROBUX!

3) 2017 DOSarrest Outage Paste (phamtheminh2409/Tìm kiếm):
502 You DOSarrest Protection Host roblox.com 502 Bad Gateway: Your request has been received, but there is no valid response from the server. DOSarrest Internet Security is a cloud based fully managed DDoS protection service. This request is unable to complete due to the above error and has not been filtered by DOSarrest. Please contact the administrator of roblox.com to resolve this issue.`;

  const obcHtml = renderShell({
    pageTitle: "Redeem Credit — Outrageous Builders Club (Aug 29, 2017)",
    eraYear: "Aug 29, 2017",
    loggedIn: true,
    username: "wikiepeidia",
    ageBracket: "<13",
    robux: "0",
    messagesCount: 119,
    friendsReqCount: 2,
    hasForum: true,
    navLabels: ["Games", "Catalog", "Develop", "ROBUX"],
    bannerTitle: "2017 Outrageous Builders Club Checkout + DOSarrest 502 Outage Relic",
    bannerMeta: "2017-08-29 16:45:53 • phamtheminh2409 • Forum + Roblox+ Control Panel era",
    extraBannerButtons:
      '<button type="button" class="r2018-mini-btn" id="btn-obc-life">Lifetime OBC Variant</button>' +
      '<button type="button" class="r2018-mini-btn" id="btn-dosarrest">Trigger 2017 DOSarrest 502</button>',
    rawSourceText: obcRaw,
    footerCopyright: "©2017 Roblox Corporation. Roblox, the Roblox logo, Robux, Bloxy, and Powering Imagination are among our registered and unregistered trademarks in the U.S. and other countries.",
    mainHtml: `
      <div id="obc-checkout-view" class="obc-card-2017">
        <div class="obc-card-banner">
          <div>
            <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#ffd573;font-weight:700;">Redeem Credit</div>
            <h1 style="margin:4px 0 0;font-size:24px;font-weight:800;color:#fff;" id="obc-plan-title">Outrageous Builders Club Annually</h1>
          </div>
          <div class="obc-price-tag" id="obc-plan-price">$129.95</div>
        </div>
        <div style="padding:22px 24px;">
          <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e3e3e3;font-size:14px;">
            <span style="color:#757575;">Product</span>
            <strong id="obc-prod-name">Outrageous Builders Club — Annual</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e3e3e3;font-size:14px;">
            <span style="color:#757575;">Renews On:</span>
            <strong id="obc-renews">8/29/2018</strong>
          </div>
          <p id="obc-terms" style="margin:16px 0 20px;font-size:13.5px;color:#606162;line-height:1.55;">
            You are buying a recurring Builders Club product with ROBLOX credit. Your credit balance will be charged every renewal period.
          </p>
          <button type="button" class="btn-play-2018" style="height:44px;font-size:16px;" onclick="alert('Offline 2017 snapshot — you had $0.00 ROBLOX credit!')">Submit Order</button>
        </div>
      </div>

      <div id="dosarrest-view" class="dosarrest-502" style="display:none;">
        <h2>502 Bad Gateway — DOSarrest Protection</h2>
        <p style="font-weight:700;color:#555;">You &rarr; DOSarrest Protection &rarr; Host: roblox.com</p>
        <p><strong>502 Bad Gateway:</strong> Your request has been received, but there is no valid response from the server.</p>
        <p>DOSarrest Internet Security is a cloud based fully managed DDoS protection service. This request is unable to complete due to the above error and has not been filtered by DOSarrest. Please contact the administrator of roblox.com to resolve this issue.</p>
      </div>
    `,
    extraScript: `<script>
      (function(){
        var life = false, dos = false;
        var bLife = document.getElementById("btn-obc-life");
        var bDos = document.getElementById("btn-dosarrest");
        bLife.addEventListener("click", function(){
          life = !life;
          bLife.classList.toggle("active", life);
          document.getElementById("obc-plan-title").textContent = life ? "Outrageous Builders Club Lifetime" : "Outrageous Builders Club Annually";
          document.getElementById("obc-plan-price").textContent = life ? "$349.95" : "$129.95";
          document.getElementById("obc-prod-name").textContent = life ? "Outrageous Builders Club — Lifetime (Add Extra ROBUX!)" : "Outrageous Builders Club — Annual";
          document.getElementById("obc-renews").textContent = life ? "Never!" : "8/29/2018";
        });
        bDos.addEventListener("click", function(){
          dos = !dos;
          bDos.classList.toggle("active", dos);
          document.getElementById("obc-checkout-view").style.display = dos ? "none" : "";
          document.getElementById("dosarrest-view").style.display = dos ? "" : "none";
        });
      })();
    </script>`,
  });
  await fs.writeFile(path.join(OUT_DIR, "2017-08-29-obc-redeem.html"), obcHtml, "utf8");

  // =========================================================================
  // HUB: restored-pages/index.html (2017-2019 Roblox Time Machine Gallery)
  // =========================================================================
  const pages = [
    {
      date: "2017-07-09 17:36",
      badge: "Ctrl+A Paste • 4,231 chars",
      title: "Roblox Promo Codes + Full Chat & Party (~190 Friends)",
      account: "wikiepeidia: <13 • 0 R$ • 119 Msgs • 2 Friend Req • Forum Era",
      desc: "Code '66555667676' typed in box + your entire open July 9, 2017 Chat & Party list (6 Online, 11 In Game, 165 Offline) + Vietnamese Chrome-Translate toggle.",
      href: "2017-07-09-promocodes.html",
      kind: "Reconstructed",
    },
    {
      date: "2017-07-10 09:15",
      badge: "Raw HTML Paste • 1,202 chars",
      title: "SFS Flight Simulator v2.7.9",
      account: "wikiepeidia: <13 • 0 R$ • 119 Msgs • 2 Friend Req",
      desc: "Recovered verbatim from an Inspect Element paste of <meta name=\"description\"> — Boeing 787 Dreamliner & Airbus A321neo update, Discord sshedhX, admin credits.",
      href: "2017-07-10-sfs-flight-simulator.html",
      kind: "Reconstructed",
    },
    {
      date: "2017-08-29 16:45",
      badge: "Ctrl+A Paste • 258 chars + Relics",
      title: "Outrageous Builders Club Redeem Credit ($129.95) + DOSarrest 502",
      account: "wikiepeidia: <13 • Forum + Roblox+ Control Panel Era",
      desc: "OBC Annual ($129.95, Renews On 8/29/2018), Lifetime ('Renews On: Never!') toggle, plus the iconic 2017 '502 You DOSarrest Protection' roblox.com outage page.",
      href: "2017-08-29-obc-redeem.html",
      kind: "Reconstructed",
    },
    {
      date: "2017-12-05 17:56",
      badge: "Ctrl+A Paste • 1,600 chars",
      title: "Friends / Following Page (Accidental Haitian Creole!)",
      account: "wikiepeidia: <13 • 0 R$ • 123 Msgs • 67 Friend Req",
      desc: "18 classic Following cards (Pokediger1, TwistedPandora, DylanTheHyper, Zyleak, etc.) with real avatars + 14 Dec 2017 chats + Haitian Creole ↔ English toggle.",
      href: "2017-12-05-friends-haitian.html",
      kind: "Reconstructed",
    },
    {
      date: "2018-05-16 13:55",
      badge: "Full Ctrl+A Paste • 2,213 chars",
      title: "Bee Swarm Simulator — Tabby Bee Release Week",
      account: "wikiepeidia: <13 • 0 R$ • 129 Msgs • 113 Friend Req",
      desc: "Complete May 16, 2018 Game Page: 9,986 Playing, 70M+ Visits, 656K+ Favs, 175K+ Likes, 3 Honey Badges with exact rarities, and 7 Recommended Games (Adopt Me at 3,602 playing!).",
      href: "2018-05-16-bee-swarm-simulator.html",
      kind: "Reconstructed",
    },
    {
      date: "2018-07-03 15:45",
      badge: "Full Ctrl+A Paste • 2,862 chars",
      title: "Mining Simulator (Logged-Out Bilingual EN/VI)",
      account: "Logged-Out View • By Runway Rumble • 179M+ Visits",
      desc: "22,151 Playing, 1M+ Favorites, full dev credits (@IsaacRBLX, @mommaBom, @BSlickComposer), 7 Recommended Games (Doomspire Brickbattle, Miner's Haven) + EN/VI toggle.",
      href: "2018-07-03-mining-simulator.html",
      kind: "Reconstructed",
    },
    {
      date: "2019-03-29 (Full DOM)",
      badge: "Full Snapshot • 520 KB HTML",
      title: "2019 Roblox Home Page (Original Full DOM Snapshot)",
      account: "wikiepeidia: 13+ • 0 R$ • 140 Msgs • 266 Friend Req • 200 Friends",
      desc: "Your original full HTML snapshot with authentic 2019 GothamSSm fonts, Wayback game thumbnails, real avatars, 30 chats, and hidden Roblox+ themes (OBC V2, Easter V2, Darkblox).",
      href: "../restored-2019.html",
      kind: "Full DOM",
    },
  ];

  const hubHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>2017–2019 Roblox Time Machine — wikiepeidia Archive</title>
  <link rel="icon" href="../assets/img/favicon.ico">
  <link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;600;700&family=Fira+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root { --bg:#0F172A; --card:rgba(27,35,54,0.85); --fg:#F8FAFC; --muted:#94A3B8; --border:rgba(148,163,184,0.22); --accent:#22C55E; --blue:#38BDF8; }
    * { box-sizing:border-box; }
    body { margin:0; min-height:100vh; font-family:"Fira Sans","Segoe UI",sans-serif; color:var(--fg); background:radial-gradient(circle at 15% 12%,rgba(56,189,248,0.14),transparent 38%),radial-gradient(circle at 85% 16%,rgba(34,197,94,0.12),transparent 40%),linear-gradient(180deg,#0B1220,#0F172A); }
    .wrap { max-width:1180px; margin:0 auto; padding:28px 20px 56px; }
    header { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:14px; margin-bottom:24px; padding-bottom:18px; border-bottom:1px solid var(--border); }
    h1 { margin:0; font-size:24px; font-weight:700; }
    .sub { margin:4px 0 0; color:var(--muted); font-size:13.5px; }
    .btn { display:inline-flex; align-items:center; gap:6px; padding:8px 14px; border-radius:7px; border:1px solid #475569; background:#1E293B; color:#fff; text-decoration:none; font-size:13px; font-weight:600; }
    .btn:hover { background:#334155; }
    .btn-green { background:var(--accent); border-color:var(--accent); color:#052E16; }
    .btn-green:hover { background:#16A34A; }
    .timeline { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
    @media (max-width:820px){ .timeline { grid-template-columns:1fr; } }
    .card { background:var(--card); backdrop-filter:blur(12px); border:1px solid var(--border); border-radius:12px; padding:18px; display:flex; flex-direction:column; justify-content:space-between; gap:12px; transition:border-color 180ms ease, transform 160ms ease; }
    .card:hover { border-color:rgba(56,189,248,0.65); transform:translateY(-2px); }
    .meta-row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; font-family:"Fira Code",monospace; font-size:11.5px; }
    .date-pill { color:var(--blue); font-weight:700; }
    .kind-pill { padding:2px 8px; border-radius:999px; background:rgba(34,197,94,0.16); border:1px solid rgba(34,197,94,0.45); color:#86EFAC; font-weight:600; }
    .card h2 { margin:0; font-size:17px; font-weight:700; color:#fff; }
    .acct { font-family:"Fira Code",monospace; font-size:12px; color:#FCD34D; }
    .desc { margin:0; font-size:13.5px; color:#CBD5E1; line-height:1.5; }
    .card-foot { display:flex; align-items:center; justify-content:space-between; gap:10px; padding-top:8px; border-top:1px solid rgba(148,163,184,0.14); }
    .src-tag { font-family:"Fira Code",monospace; font-size:11px; color:var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>wikiepeidia — 2017–2019 Roblox Time Machine</h1>
        <p class="sub">1 original full DOM snapshot (2019) + 6 authentic pages reconstructed from your 2017–2018 Google Activity Ctrl+A pastes (watch your account evolve from &lt;13 / 2 Friend Req &rarr; 13+ / 266 Friend Req!)</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-green" href="../restored-2019.html">Open 2019 Home</a>
        <a class="btn" href="../archive.html">2019 Archive Inspector</a>
      </div>
    </header>
    <div class="timeline">
      ${pages
        .map(
          (p) => `
        <article class="card">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="meta-row">
              <span class="date-pill">${esc(p.date)}</span>
              <span class="kind-pill">${esc(p.kind)}</span>
            </div>
            <h2>${esc(p.title)}</h2>
            <div class="acct">${esc(p.account)}</div>
            <p class="desc">${esc(p.desc)}</p>
          </div>
          <div class="card-foot">
            <span class="src-tag">${esc(p.badge)}</span>
            <a class="btn" href="${esc(p.href)}">Open Page &rarr;</a>
          </div>
        </article>`
        )
        .join("")}
    </div>
  </div>
</body>
</html>`;

  await fs.writeFile(path.join(OUT_DIR, "index.html"), hubHtml, "utf8");
  console.log(`[DONE] Generated 6 reconstructed 2017-2018 Roblox pages + Time Machine hub in ${OUT_DIR}`);
}

main().catch((e) => {
  console.error("[FATAL]", e);
  process.exit(1);
});
