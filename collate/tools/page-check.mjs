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

/** The map: tap every region, thing, arrow, link and row; the panel must never show a value that failed to print. */
async function checkMap(page, name) {
  const requests = [];
  page.on("request", (request) => { if (!request.url().startsWith("file:")) requests.push(request.url()); });
  const panelBroken = async (what) => {
    const text = await page.innerText("#side");
    if (text.includes("[object") || text.includes("undefined") || text.includes("NaN")) problems.push(`${name}: the panel shows a broken value after ${what}`);
    if (text.trim().length === 0) problems.push(`${name}: the panel is empty after ${what}`);
  };
  const tapAll = async (selector, what, prepare) => {
    const count = await page.locator(selector).count();
    for (let i = 0; i < count; i++) {
      if (prepare) await prepare();
      const failed = await page.locator(selector).nth(i).evaluate((node) => { node.dispatchEvent(new MouseEvent("click", { bubbles: true })); return false; }).catch(() => true);
      if (failed) problems.push(`${name}: ${what} ${i + 1} cannot be tapped`);
      await panelBroken(`${what} ${i + 1}`);
    }
    return count;
  };
  const home = () => page.locator("#all").click();
  // With the whole map in view, every region's name must be readable in full inside its block.
  await page.waitForTimeout(600);
  const cut = await page.locator("button.over").evaluateAll((blocks) => blocks.filter((block) => {
    const label = block.firstElementChild, outer = block.getBoundingClientRect(), inner = label.getBoundingClientRect();
    return label.scrollWidth > label.clientWidth + 1 || inner.right > outer.right + 1 || inner.bottom > outer.bottom + 1;
  }).map((block) => block.firstElementChild.textContent));
  if (cut.length > 0) problems.push(`${name}: region names cut off in the whole-map view: ${cut.join(", ")}`);
  const counts = {
    regions: await tapAll("button.over", "region", home),
    arrows: await tapAll("g.arr", "arrow"),
    links: await tapAll("button.join", "link"),
    things: await tapAll(".card h3 button", "thing"),
    events: await tapAll(".evs button", "event"),
    chips: await tapAll(".chips button", "word or move group"),
  };
  await home();
  const rows = await page.locator("#side button.row").count();
  for (let i = 0; i < rows; i++) { await home(); await page.locator("#side button.row").nth(i).click(); await panelBroken(`home row ${i + 1}`); }
  // An arrow's label must be the thing under a real tap at its centre, once its card is in view.
  await home();
  const things = await page.locator(".card h3 button").count();
  let covered = 0;
  for (let i = 0; i < things; i++) {
    await page.locator(".card h3 button").nth(i).evaluate((node) => node.click());
    await page.waitForTimeout(500);
    covered += await page.locator(".card").nth(i).evaluate((card) => [...card.querySelectorAll("g.arr")].filter((arrow) => {
      const box = arrow.querySelector("rect.p").getBoundingClientRect(), top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const inView = box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
      return inView && !arrow.contains(top);
    }).length);
  }
  if (covered > 0) problems.push(`${name}: ${covered} arrow labels are covered by something else`);
  if (requests.length > 0) problems.push(`${name}: the page asked the network for ${requests[0]}`);
  console.log(`${name}: ${Object.entries(counts).map(([key, n]) => `${n} ${key}`).join(", ")}, ${rows} home rows`);
}

const browser = await chromium.launch();
const problems = [];
for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1100, height: 900 }]]) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on("pageerror", (error) => problems.push(`${name}: script error: ${error.message}`));
  await page.goto(pathToFileURL(resolve(target)).href);
  if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) problems.push(`${name}: the page scrolls sideways`);

  if (await page.$("#map")) { await checkMap(page, name); continue; }
  const signals = await page.$$("button.signal");
  for (const [i, signal] of signals.entries()) {
    const expects = Number(((await signal.$eval(".n", (n) => n.textContent).catch(() => "0")).match(/\d+/) ?? ["0"])[0]);
    await signal.click();
    const rows = await signal.evaluate((head) => head.nextElementSibling?.querySelectorAll(".st").length ?? 0);
    if (expects > 0 && rows === 0) problems.push(`${name}: signal ${i + 1} opens to nothing`);
  }
  const groups = await page.$$(".more button");
  for (const [i, group] of groups.entries()) {
    await group.click();
    const rows = await group.evaluate((button) => button.closest("figure").nextElementSibling?.querySelectorAll(".st").length ?? 0);
    if (rows === 0) problems.push(`${name}: the group of undrawn moves ${i + 1} opens to nothing`);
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
  console.log(`${name}: ${signals.length} signals, ${labels.length} labels, ${groups.length} groups of undrawn moves`);
}
await browser.close();
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
