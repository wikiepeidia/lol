import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import * as cheerio from "cheerio";

const ROOT = path.resolve(import.meta.dirname, "..");

test("offline catalogue preserves every field in each archive dataset", () => {
  const $ = cheerio.load(fs.readFileSync(path.join(ROOT, "metadata.html"), "utf8"));
  const datasets = JSON.parse($("#datasets").text());
  const files = fs.readdirSync(path.join(ROOT, "assets"), { recursive: true })
    .filter(name => name.endsWith(".json")).map(name => "assets/" + name.split(path.sep).join("/"));
  assert.deepEqual(datasets.map(source => source.file).sort(), ["archive-dump.json", ...files].sort());
  for (const { file, data } of datasets) {
    assert.deepEqual(data, JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")), file);
  }
});

function checkLocalRefs(htmlPath) {
  const dir = path.dirname(htmlPath);
  const html = fs.readFileSync(htmlPath, "utf8");
  const $ = cheerio.load(html);
  const missing = [];
  $("link[href], script[src], img[src]").each((_, el) => {
    const val = $(el).attr("href") || $(el).attr("src") || "";
    if (!val || val.startsWith("data:") || val.startsWith("http://") || val.startsWith("https://")) return;
    if (!fs.existsSync(path.resolve(dir, val))) {
      missing.push(val);
    }
  });
  return { html, $, missing };
}

test("ORIGINAL.html is preserved completely untouched", () => {
  const orig = path.join(ROOT, "ORIGINAL.html");
  assert.ok(fs.existsSync(orig), "ORIGINAL.html must exist");
  assert.equal(fs.statSync(orig).size, 520916, "ORIGINAL.html byte size must match original snapshot");
});

test("restored-2019.html has clean 2019 DOM, zero extension leaks, and all local assets present", () => {
  const { html, $, missing } = checkLocalRefs(path.join(ROOT, "restored-2019.html"));
  assert.ok(html.startsWith("<!DOCTYPE html>"), "must start with <!DOCTYPE html>");
  assert.ok(!html.includes("chrome-extension://"), "must not contain chrome-extension:// URLs");
  assert.equal($("#navbar-rplus, #rplus-quickinfo, .rplus-stream-list").length, 0, "must strip injected Roblox+ DOM");
  assert.equal($('a[href="/my/account?tab=rplus"]').length, 0, "must strip Roblox+ Control Panel link");

  const robuxLinks = $("a.buy-robux")
    .map((_, el) => $(el).text().trim())
    .get();
  assert.deepEqual(robuxLinks, ["Robux", "Robux"], "must restore Roblox+-hijacked Trade nav links back to Robux");
  assert.deepEqual(missing, [], `missing local refs in restored-2019.html: ${missing.join(", ")}`);
});

test("all 10 authentic 2019 GothamSSm fonts are cached and referenced in base-gotham.css", () => {
  const cssPath = path.join(ROOT, "assets", "css", "base-gotham.css");
  const css = fs.readFileSync(cssPath, "utf8");
  const refs = [...css.matchAll(/url\(['"]?([^'")]+GothamSSm[^'")]+)['"]?\)/g)].map((m) => m[1]);
  assert.equal(refs.length, 10, "expected 10 GothamSSm font URLs in base-gotham.css");
  for (const r of refs) {
    const abs = path.resolve(path.dirname(cssPath), r);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 10000, `font missing or empty: ${r}`);
  }
});

test("extracted Roblox+ themes and authentic assets exist with valid file signatures", () => {
  const checks = [
    ["themes/obc-theme-v2.css", null],
    ["themes/easter-theme-v2.css", null],
    ["themes/darkblox-theme.css", null],
    ["themes/rplus/rplus-ui.css", null],
    ["themes/obc/obc-bg.jpg", Buffer.from([0xff, 0xd8, 0xff])],
    ["themes/easter/EasterBackground.png", Buffer.from([0x89, 0x50, 0x4e, 0x47])],
    ["themes/easter/EasterBar.png", Buffer.from([0x89, 0x50, 0x4e, 0x47])],
    ["themes/easter/EasterIcons.svg", null],
    ["themes/rplus/icon_32x32.png", Buffer.from([0x89, 0x50, 0x4e, 0x47])],
    ["themes/rplus/navicon.png", Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  ];
  for (const [rel, magic] of checks) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `missing theme asset: ${rel}`);
    const buf = fs.readFileSync(abs);
    assert.ok(buf.length > 100, `empty theme asset: ${rel}`);
    if (magic) {
      assert.deepEqual(buf.subarray(0, magic.length), magic, `invalid magic bytes for ${rel}`);
    }
  }
});

test("archive-dump.json contains complete forensic data with 42/42 resolved user IDs", () => {
  const dump = JSON.parse(fs.readFileSync(path.join(ROOT, "archive-dump.json"), "utf8"));
  assert.equal(dump.account.username, "wikiepeidia");
  assert.equal(dump.account.userId, "186311650");
  assert.equal(dump.stats.totalChatConversations, 30);
  assert.equal(dump.stats.totalUniqueDiscoveredUsers, 42);
  assert.equal(dump.stats.totalGameCards, 24);
  assert.equal(dump.stats.hiddenPlaceIdsFound, 7);
  assert.equal(dump.stats.environmentUrlsCount, 47);
  const resolved = dump.allDiscoveredUsers.filter((u) => Boolean(u.userId)).length;
  assert.equal(resolved, 42, "all 42 discovered users should have resolved Roblox User IDs");
  assert.equal(dump.unresolvedGroupUids.length, 0, "no unresolved group UIDs should remain");
  assert.ok(dump.deepForensics, "deepForensics section must be merged into archive-dump.json");
  assert.equal(dump.deepForensics.discoveredPlaces.length, 13);
  assert.equal(dump.deepForensics.discoveredLibraryAssets.length, 19);
  assert.equal(dump.deepForensics.discoveredGroups.length, 10);
  assert.equal(dump.deepForensics.discoveredVisitedUsers.length, 10);
  assert.equal(dump.deepForensics.crossEraFriends.persistent2017To2019Count, 20);
  assert.equal(dump.deepForensics.robloxAudioArchive.totalFiles, 50);
  assert.equal(
    dump.deepForensics.robloxAudioArchive.files.every((f) => Boolean(f.assetId) && Boolean(f.status) && Boolean(f.notes)),
    true,
    "all 50 audio archive entries must have Asset ID / Bypassed status and track notes"
  );
  assert.ok(
    dump.deepForensics.robloxAudioArchive.files.some((f) => f.assetId === "8661559522"),
    "expected verified Asset ID 8661559522 for nh-c-t-t.ogg"
  );
  assert.ok(
    dump.deepForensics.robloxAudioArchive.files.some((f) => f.assetId === "1040456848" && f.name === "Noi-Nay-Co-Co-MiNi-Anti.m4a"),
    "expected verified Asset ID 1040456848 for Noi-Nay-Co-Co-MiNi-Anti.m4a"
  );
  assert.ok(
    dump.deepForensics.robloxAudioArchive.files.some((f) => f.assetId.includes("Bypassed audio")),
    "expected Bypassed audio label for Creator Store audios without public IDs"
  );

  const tl = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "roblox-timeline-full.json"), "utf8"));
  assert.equal(tl.totalEntries, 1451);
  assert.equal(tl.redactedCount, 368);
  assert.equal(tl.entries.filter(entry => entry.redacted).length, tl.redactedCount);
  assert.ok(tl.entries.every(entry => !/\b[a-z]:[\\/]/i.test(entry.text)));
  assert.equal(tl.implicitEntriesAdded, 32);
  assert.ok(tl.firstEntry.date.startsWith("2015-10-20"), "first Roblox activity must be 2015-10-20 Sinking Ship Simulator");
  assert.equal(tl.entries.filter((e) => !e.year).length, 0, "all timeline entries must have valid parsed timestamps");

  const validAcctRe = /^Account #[1-4]$/;
  assert.equal(
    tl.entries.every((e) => validAcctRe.test(e.account)),
    true,
    "all timeline account labels must be anonymized as Account #1..#4"
  );
  assert.equal(
    dump.deepForensics.sourcesScanned.googleActivityAccounts.every((a) => validAcctRe.test(a)),
    true,
    "googleActivityAccounts must be anonymized as Account #1..#4"
  );
  assert.equal(
    dump.deepForensics.accountEvolution.every((e) => validAcctRe.test(e.account) || e.account === "ORIGINAL.html"),
    true,
    "accountEvolution source labels must be anonymized"
  );

  const bannedRe = /free[\s\-_]*robux|free-robuux|robuxhack|wearedevs\.net|dllinjector\.com|muarobux\.com|robuxviet\.com|robloxbot-roblox-free-rob|roblox\s*script\s*executor|roblox\s*exploit/i;
  const emailOrPathRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[A-Za-z]:\\Users\\|[A-Za-z]:\\Music|OneDrive/i;
  const leakedTl = tl.entries.filter(
    (e) => (!e.redacted && bannedRe.test(`${e.text} ${e.url || ""}`)) || emailOrPathRe.test(`${e.text} ${e.url || ""} ${e.account}`)
  );
  assert.deepEqual(leakedTl, [], "no uncensored free robux, exploit, shop, email, or local path may remain in timeline");

  const mx = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "roblox-media-extras.json"), "utf8"));
  assert.equal(mx.summary.youtubeVideosTotal, 371);
  assert.equal(mx.summary.youtubeWithAnyArchiveMirror, 39);
  assert.equal(mx.summary.twitchHighlightsTotal, 46);
  assert.equal(mx.summary.internetArchiveItemsTotal, 11);
  assert.equal(mx.expiredPrivateServerLinks.length, 2);
  assert.equal(mx.creatorPortfolio.publicPlaces.length, 5);
  assert.ok(mx.creatorPortfolio.publicPlaces.some((p) => p.placeId === "2853570418" && p.visits === 25579));
  assert.ok(mx.creatorPortfolio.publicPlaces.some((p) => p.placeId === "557007884"));
  assert.equal(mx.creatorPortfolio.gameThumbnailsAndDecals.length, 53);
  assert.ok(
    mx.creatorPortfolio.gameThumbnailsAndDecals.every((im) => !/exploit/i.test(im.name)),
    "creator thumbnails must not include exploit-titled assets"
  );
  assert.equal(mx.creatorPortfolio.originalAudioUploads.length, 27);
  assert.equal(mx.openaiRobloxForensics.curatedConversations.length, 105);
  assert.equal(mx.openaiRobloxForensics.recoveredPre2022CommunityAudioIds.length, 149);
  assert.ok(
    mx.openaiRobloxForensics.recoveredPre2022CommunityAudioIds.every(
      (a) => a.created <= "2022-03-22" && a.creator.toLowerCase() !== "distrokidofficial"
    ),
    "recovered community audio IDs must be strictly pre-2022 and exclude bypassed Creator Store uploads"
  );
  assert.equal(mx.openaiRobloxForensics.recoveredPre2022OfficialAudioIds.length, 116);
  assert.equal(mx.socialExportAudit.publicPostsAndCommentsRobloxHits, 0);
  assert.equal(mx.socialExportAudit.directMessageRobloxMentions, 10);
  const mxRaw = JSON.stringify(mx);
  assert.ok(!emailOrPathRe.test(mxRaw), "roblox-media-extras.json must not contain emails or local paths");
  assert.ok(mxRaw.includes("16782112033716623803554946989799"), "expected re-added expired Bee Swarm VIP private server link");
  assert.ok(mxRaw.includes("ytBKQdFfak0"), "expected rescued RBLX04 vs Super Nostalgia Zone vs RETROBLOX video");
  assert.ok(!bannedRe.test(mxRaw), "roblox-media-extras.json must not contain uncensored free robux / exploit / shop / bypassed ID links");

  const md = fs.readFileSync(path.join(ROOT, "ARCHIVE-DUMP.md"), "utf8");
  const bannedMdRe = /muarobux\.com|wearedevs\.net|free-robuux|robloxbot-roblox-free-rob|RobuxHack/i;
  assert.ok(md.includes("| File | Roblox Asset ID / Status | Track / Notes | Type | Size (KB) |"));
  assert.ok(md.includes("Bypassed audio (ID redacted)"));
  assert.ok(md.includes("1040456848"));
  assert.ok(md.includes("## 13. YouTube Watch History"));
  assert.ok(md.includes("## 14. `@wikiepeidia` Creator Portfolio"));
  assert.ok(!bannedMdRe.test(md), "ARCHIVE-DUMP.md must not contain uncensored free robux / exploit / shop / bypassed ID links");
  assert.ok(!emailOrPathRe.test(md), "ARCHIVE-DUMP.md must not contain email addresses or local user paths");

  assert.ok(
    dump.deepForensics.robloxAudioArchive.files.some((f) => f.assetId === "5401700046"),
    "expected recovered Asset ID 5401700046 for B-i-Ca-H-Ch-Minh-Ballad-of-Ho-Chi-Minh.mp3"
  );
  assert.ok(
    Array.isArray(dump.deepForensics.robloxAudioArchive.historicalCrossSourceAudioIds) &&
      dump.deepForensics.robloxAudioArchive.historicalCrossSourceAudioIds.length >= 50,
    "expected >=50 cross-source historical pre-2022 Roblox audio IDs"
  );

  for (const doc of ["AGENTS.md", "CLAUDE.md", "GEMINI.md", "ROBLOX-AUDIO-ARCHIVE.md"]) {
    assert.ok(fs.existsSync(path.join(ROOT, doc)), `${doc} must exist`);
  }
  const audioMd = fs.readFileSync(path.join(ROOT, "ROBLOX-AUDIO-ARCHIVE.md"), "utf8");
  assert.ok(audioMd.includes("5401700046"));
  assert.ok(audioMd.includes("1040456848"));
  assert.ok(audioMd.includes("Noi-Nay-Co-Co-MiNi-Anti.m4a"));
  assert.ok(audioMd.includes("https://archive.org/details/roblox-pre2022-audio-archive-wikiepeidia"));
  assert.ok(!emailOrPathRe.test(audioMd), "ROBLOX-AUDIO-ARCHIVE.md must not contain emails or local paths");
  assert.ok(!bannedMdRe.test(audioMd), "ROBLOX-AUDIO-ARCHIVE.md must not contain bypassed/exploit IDs");
});

test("all 6 reconstructed 2017-2018 pages and Time Machine hub exist with zero broken local refs", () => {
  const expected = [
    ["restored-pages/index.html", "2017–2019 Roblox Time Machine"],
    ["restored-pages/2018-05-16-bee-swarm-simulator.html", "Tabby Bee"],
    ["restored-pages/2018-07-03-mining-simulator.html", "179M+"],
    ["restored-pages/2017-07-09-promocodes.html", "66555667676"],
    ["restored-pages/2017-12-05-friends-haitian.html", "Jwèt"],
    ["restored-pages/2017-07-10-sfs-flight-simulator.html", "2.7.9"],
    ["restored-pages/2017-08-29-obc-redeem.html", "DOSarrest"],
  ];
  for (const [rel, needle] of expected) {
    const { html, missing } = checkLocalRefs(path.join(ROOT, rel));
    assert.ok(html.startsWith("<!DOCTYPE html>"), `${rel} must start with <!DOCTYPE html>`);
    assert.ok(html.includes(needle), `${rel} must contain expected recovered text "${needle}"`);
    assert.deepEqual(missing, [], `missing local refs in ${rel}: ${missing.join(", ")}`);
  }
});

test("authentic Bee Swarm Honey Badges and reconstructed assets manifest are cached", () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/thumbs/reconstructed/manifest.json"), "utf8"));
  for (const slug of ["honey-1m", "honey-10m", "honey-100m"]) {
    assert.ok(m.badges?.[slug]?.path, `missing badge ${slug}`);
    const abs = path.join(ROOT, m.badges[slug].path);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 500, `missing badge file ${abs}`);
  }
  assert.ok(Object.keys(m.avatars).length >= 40, "expected >=40 cached 2017 avatars");
  assert.ok(Object.keys(m.gameIcons).length >= 12, "expected >=12 cached classic game icons");
  assert.ok(m.gameMedia["bee-swarm"] && m.gameMedia["mining-sim"], "expected 768x432 hero media for Bee Swarm & Mining Sim");
});
