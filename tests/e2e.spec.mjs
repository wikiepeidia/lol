import { test, expect } from "@playwright/test";

test("browse asset metadata and find the last timeline record offline", async ({ page, context }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.goto("/archive");
  await page.getByRole("link", { name: "Browse all metadata" }).click();
  await context.setOffline(true);
  await page.getByRole("combobox", { name: "Collection" }).selectOption({ label: "Recovered assets" });
  await page.getByRole("searchbox").fill("recoveredAt");
  await page.locator("#records summary").click();
  await expect(page.locator("#records pre")).toContainText(/\d{4}-\d{2}-\d{2}/);
  await page.getByRole("combobox", { name: "Collection" }).selectOption({ label: "Activity timeline" });
  await page.getByRole("searchbox").fill("entries[");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("#count")).toContainText("41–80");
  const last = await page.evaluate(() => JSON.parse(document.querySelector("#datasets").textContent)
    .find(source => source.title === "Activity timeline").data.entries.length - 1);
  await page.getByRole("searchbox").fill("entries[" + last + "]");
  await page.locator("#records summary").click();
  await expect(page.locator("#records pre")).toContainText('"text"');
});

function trackHealth(page) {
  const errors = [];
  const failedLocal = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (res) => {
    const url = res.url();
    if (url.startsWith("http://127.0.0.1:") && res.status() >= 400) {
      failedLocal.push(`${res.status()} ${url}`);
    }
  });
  return { errors, failedLocal };
}

async function assertVisibleImagesLoaded(page) {
  const broken = await page.evaluate(() => {
    return [...document.querySelectorAll("img")]
      .filter((img) => {
        const style = getComputedStyle(img);
        const rect = img.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      })
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute("src") || img.alt || "(no src)");
  });
  expect(broken, `Broken visible images: ${broken.join(", ")}`).toEqual([]);
}

test.describe("2019 Roblox Home (restored-2019.html)", () => {
  test("renders cleanly with zero errors, working themes, R+ toggle, popovers, and chat dock", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.locator("#HomeContainer h1")).toContainText("Hello, wikiepeidia!");
    await expect(page.locator("#header a.buy-robux").first()).toHaveText("Robux");
    await assertVisibleImagesLoaded(page);

    // Theme switcher: OBC V2 -> Easter V2 -> Darkblox -> Roblox+ UI -> 1273 Rainbow -> Vanilla
    await page.click('#r2019-toolbar [data-theme="obc-theme-v2"]');
    await expect(page.locator("html")).toHaveClass(/obc-theme-v2/);

    await page.click('#r2019-toolbar [data-theme="easter-theme-v2"]');
    await expect(page.locator("html")).toHaveClass(/easter-theme-v2/);

    await page.click('#r2019-toolbar [data-theme="darkblox-theme"]');
    await expect(page.locator("html")).toHaveClass(/darkblox-theme/);

    await page.click('#r2019-toolbar [data-egg="rplus"]');
    await expect(page.locator("html")).toHaveClass(/r2019-rplus-ui/);
    await expect(page.locator("#r2019-navbar-rplus")).toBeVisible();

    await page.click('#r2019-toolbar [data-egg="rainbow"]');
    await expect(page.locator("html")).toHaveClass(/r2019-rockefeller/);

    await page.click('#r2019-toolbar [data-theme=""]');
    await expect(page.locator("html")).not.toHaveClass(/darkblox-theme|easter-theme-v2|obc-theme-v2/);

    // Top search dropdown
    await page.fill("#navbar-search-input", "Bee Swarm");
    await expect(page.locator("#navbar-universal-search")).toHaveClass(/r2019-search-open/);
    await expect(page.locator(".rbx-navbar-search-string").first()).toHaveText("Bee Swarm");

    // Notification bell popover
    await page.click("#nav-ns-icon");
    await expect(page.locator("#notification-stream")).not.toHaveClass(/invisible/);

    // 2019 Chat dock: expand, filter BaconWarrior201, open dialog, send message
    await page.click("#chat-header");
    await expect(page.locator("#chat-container")).not.toHaveClass(/collapsed/);
    await page.fill("#chat-body .chat-search-input", "BaconWarrior");
    const firstChat = page.locator("#chat-friends .chat-friend-container").first();
    await expect(firstChat).toContainText("BaconWarrior201");
    await firstChat.click();

    const dialog = page.locator(".r2019-chat-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("would u give robux to mah sissy?");
    await dialog.locator("input").fill("no robux");
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog.locator(".dialog-msg.outbound")).toContainText("no robux");

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });
});

test.describe("2019 Archive Inspector (/archive)", () => {
  test("loads archive-dump.json, renders KPIs, tabs, filters, and search", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/archive", { waitUntil: "networkidle" });

    await expect(page.locator("#cnt-chats")).toHaveText("30");
    await expect(page.locator("#cnt-users")).toHaveText("42");
    await expect(page.locator("#cnt-apis")).toHaveText("47");

    // Chats tab + Unread filter
    await page.click('#tab-list [data-tab="chats"]');
    await expect(page.locator("#tab-chats")).toBeVisible();
    await page.click('#tab-chats [data-cfilter="unread"]');
    await expect(page.locator("#tab-chats tbody tr")).toHaveCount(3);

    // Games tab + global search for Bubble Gum Simulator VIP server code
    await page.click('#tab-list [data-tab="games"]');
    await page.fill("#global-search", "VkMnk84asE6JMKOM9j1ErM35_jl2cfrZ");
    await expect(page.locator("#tab-games")).toContainText("2512643572");

    // Deep Forensics tab (2015-2026)
    await page.fill("#global-search", "");
    await page.click('#tab-list [data-tab="deep"]');
    await expect(page.locator("#tab-deep")).toBeVisible();
    await expect(page.locator("#cnt-deep")).toHaveText("1724");
    await expect(page.locator("#tab-deep")).toContainText("Plane-Roleplay");
    await expect(page.locator("#tab-deep")).toContainText("MyUsernamesThis");
    await expect(page.locator("#tab-deep")).toContainText("2015-10-20");
    await expect(page.locator("#tab-deep")).toContainText("8661559522");
    await expect(page.locator("#tab-deep")).toContainText("1040456848");
    await expect(page.locator("#tab-deep")).toContainText("Noi-Nay-Co-Co-MiNi-Anti.m4a");
    await expect(page.locator("#tab-deep")).toContainText("Bypassed audio (ID redacted)");
    await expect(page.locator("#tab-deep")).not.toContainText("muarobux.com");
    await expect(page.locator("#tab-deep")).not.toContainText("free-robuux");

    // Full History Log tab (1,451 chronological entries from 2015-10-20 to 2026-05-05)
    await page.click('#tab-list [data-tab="history"]');
    await expect(page.locator("#tab-history")).toBeVisible();
    await expect(page.locator("#cnt-history")).toHaveText("1451");
    await page.click('#tab-history [data-hyear="2015"]');
    await expect(page.locator("#tab-history tbody tr")).toHaveCount(10);
    await expect(page.locator("#tab-history")).toContainText("Sinking-Ship-Simulator-v0-7-1");
    await page.click('#tab-history [data-hyear="2017"]');
    await expect(page.locator("#tab-history")).toContainText("[Redacted —");
    await page.click('#tab-history [data-hredacted="toggle"]');
    await expect(page.locator("#tab-history")).not.toContainText("[Redacted —");

    // YouTube, Twitch & Web Archive tab (371 YT videos, 39 Wayback/IA mirrors, 46 Twitch highlights, 11 IA items)
    await page.click('#tab-list [data-tab="media"]');
    await expect(page.locator("#tab-media")).toBeVisible();
    await expect(page.locator("#cnt-media")).toHaveText("428");
    await expect(page.locator("#tab-media")).toContainText("roblox-pre2022-audio-archive-wikiepeidia");
    await expect(page.locator("#tab-media")).toContainText("natro-macro-v-0.5.1");
    await expect(page.locator("#tab-media")).toContainText("i play mining sim&beeswarmsim");
    await expect(page.locator("#tab-media")).toContainText("16782112033716623803554946989799");
    await expect(page.locator("#tab-media")).toContainText("RBLX04 vs Super Nostalgia Zone vs RETROBLOX");
    await page.click('#tab-media [data-mfilter="archived"]');
    await expect(page.locator("#tab-media")).toContainText("PLAYING WITH ONETT!");
    await expect(page.locator("#tab-media")).toContainText("The Removal Of Roblox Guests");

    // Creator & Dev Forensics tab (@wikiepeidia portfolio + sanitized OpenAI dev logs)
    await page.click('#tab-list [data-tab="creator"]');
    await expect(page.locator("#tab-creator")).toBeVisible();
    await expect(page.locator("#cnt-creator")).toHaveText("455");
    await expect(page.locator("#tab-creator")).toContainText("2853570418");
    await expect(page.locator("#tab-creator")).toContainText("25,579");
    await expect(page.locator("#tab-creator")).toContainText("My first place");
    await expect(page.locator("#tab-creator")).toContainText("Natro Macro to HIVE HUB");
    await expect(page.locator("#tab-creator")).not.toContainText("DistrokidOfficial");
    await expect(page.locator("#tab-creator")).not.toContainText("exploit game");
    await page.click('#tab-creator [data-oakind="official"]');
    await expect(page.locator("#tab-creator")).toContainText("Spring In Saigon");
    await expect(page.locator("#tab-creator")).toContainText("1838910172");

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });
});

test.describe("2017–2018 Reconstructed Roblox Pages (/time-machine)", () => {
  test("Time Machine Hub lists all 7 pages and links cleanly", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/time-machine", { waitUntil: "networkidle" });
    await expect(page.locator("article.card")).toHaveCount(7);
    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("May 16, 2018 Bee Swarm Simulator: hero, 3 real Honey Badges, tabs, Play modal, raw source", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2018-05-16-bee-swarm-simulator.html", { waitUntil: "networkidle" });

    await expect(page.locator("h1")).toHaveText("Bee Swarm Simulator");
    await expect(page.locator(".age-bracket-label")).toContainText("wikiepeidia: <13");
    await expect(page.locator(".badge-row-2018 img")).toHaveCount(3);
    await assertVisibleImagesLoaded(page);

    // Tabs
    await page.click('.rbx-tab-2018[data-panel="store"]');
    await expect(page.locator('[data-tab-panel="store"]')).toBeVisible();
    await page.click('.rbx-tab-2018[data-panel="about"]');

    // Raw Ctrl+A drawer
    await page.click("#btn-toggle-raw");
    await expect(page.locator("#raw-source-drawer")).toBeVisible();
    await expect(page.locator("#raw-source-drawer")).toContainText("Tabby Bee");

    // Play launcher modal
    await page.click(".btn-play-2018[data-launch-game]");
    await expect(page.locator("#r2018-launch-modal")).toHaveClass(/open/);
    await page.click("#btn-close-launch");
    await expect(page.locator("#r2018-launch-modal")).not.toHaveClass(/open/);

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("July 3, 2018 Mining Simulator: hero + EN/VI Chrome-Translate toggle", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2018-07-03-mining-simulator.html", { waitUntil: "networkidle" });

    await expect(page.locator("h1")).toHaveText("Mining Simulator");
    await assertVisibleImagesLoaded(page);

    await page.click("#btn-toggle-vi");
    await expect(page.locator("h1")).toHaveText("Trình mô phỏng khai phá");
    await expect(page.locator("#mining-desc-vi")).toBeVisible();

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("July 9, 2017 Promo Codes: 66555667676 redeem + 190+ friends Chat & Party search", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2017-07-09-promocodes.html", { waitUntil: "networkidle" });

    await expect(page.locator("#promo-code-input")).toHaveValue("66555667676");
    await page.click("#btn-redeem-promo");
    await expect(page.locator("#promo-status")).toContainText("Invalid Promo Code");

    // Live search in July 9, 2017 Chat & Party dock
    await page.fill("#chat-body .chat-search-input", "kio00087");
    await expect(page.locator('#chat-friends li.chat-friend:visible')).toHaveCount(1);
    await expect(page.locator('#chat-friends li.chat-friend:visible')).toContainText("In Game");

    await assertVisibleImagesLoaded(page);
    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("Dec 5, 2017 Haitian Creole Friends: 18 Following avatars + Haitian Creole <-> English toggle", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2017-12-05-friends-haitian.html", { waitUntil: "networkidle" });

    await expect(page.locator(".friend-card-2017")).toHaveCount(18);
    await expect(page.locator("h1")).toHaveText("Zanmi mwen yo");
    await assertVisibleImagesLoaded(page);

    await page.click("#btn-ht-en");
    await expect(page.locator("h1")).toHaveText("My Friends");
    await expect(page.locator('[data-i18n="nav_games"]')).toHaveText("Games");

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("July 10, 2017 SFS Flight Simulator v2.7.9 renders cleanly", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2017-07-10-sfs-flight-simulator.html", { waitUntil: "networkidle" });

    await expect(page.locator("h1")).toHaveText("SFS Flight Simulator");
    await expect(page.locator(".game-desc-pre")).toContainText("2.7.9");
    await assertVisibleImagesLoaded(page);
    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });

  test("Aug 29, 2017 OBC Redeem Credit: Annual -> Lifetime toggle + DOSarrest 502 toggle", async ({ page }) => {
    const { errors, failedLocal } = trackHealth(page);
    await page.goto("/restored-pages/2017-08-29-obc-redeem.html", { waitUntil: "networkidle" });

    await expect(page.locator("#obc-plan-price")).toHaveText("$129.95");
    await page.click("#btn-obc-life");
    await expect(page.locator("#obc-renews")).toHaveText("Never!");

    await page.click("#btn-dosarrest");
    await expect(page.locator("#dosarrest-view")).toBeVisible();
    await expect(page.locator("#dosarrest-view")).toContainText("DOSarrest Protection");

    expect(errors).toEqual([]);
    expect(failedLocal).toEqual([]);
  });
});
