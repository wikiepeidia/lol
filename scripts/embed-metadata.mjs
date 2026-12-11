import fs from "node:fs/promises";

const root = new URL("../", import.meta.url);
const page = new URL("metadata.html", root);
const sources = [
  ["2019 snapshot", "archive-dump.json"],
  ["Activity timeline", "assets/roblox-timeline-full.json"],
  ["Media collection", "assets/roblox-media-extras.json"],
  ["Deep forensics", "assets/deep-forensics-2017-2019.json"],
  ["Recovered assets", "assets/recovery-manifest.json"],
  ["Reconstructed artwork", "assets/thumbs/reconstructed/manifest.json"],
];
const datasets = await Promise.all(sources.map(async ([title, file]) => ({
  title, file, data: JSON.parse(await fs.readFile(new URL(file, root), "utf8")),
})));
const html = await fs.readFile(page, "utf8");
const slot = /(<script id="datasets" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!slot.test(html)) throw new Error("Missing metadata slot");
const payload = JSON.stringify(datasets).replaceAll("<", "\\u003c");
await fs.writeFile(page, html.replace(slot, (_, open, close) => open + payload + close));
