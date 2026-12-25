#!/usr/bin/env node
// Opens a built page in headless Chromium and taps every signal and every diagram label.
// Usage: node page-check.mjs docs/domain/changes/<to>-<area>.html
// Needs Playwright with Chromium (npx playwright install chromium). Without it, say the page was not seen.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const target = process.argv[2];
if (!target) { console.error("usage: node page-check.mjs <page.html>"); process.exit(2); }
let chromium;
// `require` finds a globally installed Playwright (NODE_PATH); `import` alone does not.
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { console.error("Playwright is not installed: the page was not seen."); process.exit(3); }

const browser = await chromium.launch();
const problems = [];
for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1100, height: 900 }]]) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on("pageerror", (error) => problems.push(`${name}: script error: ${error.message}`));
  await page.goto(pathToFileURL(resolve(target)).href);
  if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) problems.push(`${name}: the page scrolls sideways`);

  const signals = await page.$$("button.signal");
  for (const [i, signal] of signals.entries()) {
    const expects = Number(((await signal.$eval(".n", (n) => n.textContent).catch(() => "0")).match(/\d+/) ?? ["0"])[0]);
    await signal.click();
    const rows = await signal.evaluate((head) => head.nextElementSibling?.querySelectorAll(".st").length ?? 0);
    if (expects > 0 && rows === 0) problems.push(`${name}: signal ${i + 1} opens to nothing`);
  }
  const labels = await page.$$("g.anchor");
  for (const label of labels) {
    await label.scrollIntoViewIfNeeded();
    const box = await (await label.$(".pill")).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if ((await label.getAttribute("aria-pressed")) !== "true") problems.push(`${name}: label "${await label.getAttribute("aria-label")}" cannot be tapped`);
  }
  const clipped = await page.$$eval("svg[role=img]", (svgs) => svgs.filter((s) => { const v = s.viewBox.baseVal; return [...s.querySelectorAll("rect.node")].some((r) => r.x.baseVal.value < v.x || r.x.baseVal.value + r.width.baseVal.value > v.x + v.width); }).length);
  if (clipped > 0) problems.push(`${name}: ${clipped} diagrams have a state outside the view`);
  console.log(`${name}: ${signals.length} signals, ${labels.length} labels`);
}
await browser.close();
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
