#!/usr/bin/env node
// Opens a built page in headless Chromium at phone and desktop size, and the map at a wide size too. On a change page
// it taps every signal and diagram label; on the map it opens every address, searches, reloads, goes back, measures the
// diagrams and, where the map has groups, walks the groups view.
// Usage: node page-check.mjs <docs/domain/map.html or docs/domain/changes/<to>-<area>.html>
// Needs Playwright with Chromium (npx playwright install chromium). Without it, say the page was not seen.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const target = process.argv[2];
if (!target) { console.error("usage: node page-check.mjs <page.html>"); process.exit(2); }

/** Playwright from beside this file, from the repository the command runs in, or installed globally; null without it. */
function findChromium() {
  // `require` finds a globally installed Playwright (NODE_PATH); `import` alone does not.
  for (const from of [import.meta.url, resolve("package.json")]) {
    try { return createRequire(from)("playwright").chromium; } catch { /* look in the next place */ }
  }
  return null;
}
const chromium = findChromium();
if (!chromium) { console.error("Playwright is not installed: the page was not seen."); process.exit(3); }

/** Runs in the page: opens every address the panel links to, and reports what is wrong with any of them. */
async function visitAll() {
  const side = document.getElementById("side"), seen = new Set([""]), queue = [""], wrong = [];
  const open = (address) => new Promise((done) => {
    if (location.hash === address || (!address && location.hash.length < 2)) return done();
    addEventListener("hashchange", () => done(), { once: true });
    location.hash = address;
  });
  while (queue.length > 0) {
    const address = queue.shift();
    await open(address);
    const text = side.textContent;
    if (/\[object|undefined|NaN/.test(text)) wrong.push(`${address || "home"} shows a value that failed to print`);
    if (address && text.includes("Not on this map")) wrong.push(`${address} leads nowhere`);
    for (const link of side.querySelectorAll('a[href^="#"]')) {
      const next = link.getAttribute("href").replace(/^#$/, "");
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  await open("");
  return { visited: seen.size, wrong };
}

/** Runs in the page: links drawn across a region that is not one of their two ends. */
function linksAcrossRegions() {
  const boxes = [...document.querySelectorAll(".region")].map((region) => ({ x: region.offsetLeft, y: region.offsetTop, r: region.offsetLeft + region.offsetWidth, b: region.offsetTop + region.offsetHeight }));
  return [...document.querySelectorAll("#wires path")].filter((path) => {
    for (let along = 0; along < path.getTotalLength(); along += 12) {
      const { x, y } = path.getPointAtLength(along);
      if (boxes.some((box) => x > box.x + 6 && x < box.r - 6 && y > box.y + 6 && y < box.b - 6)) return true;
    }
    return false;
  }).length;
}

/**
 * The groups view: a tile for every region, a tap puts a region in the middle with what it meets around it, no box or
 * tile overlapping another, and a tap on the middle opens the region. Zoom, pinch and keys step between the views.
 */
async function checkGroups(page, atlas, { problem, settle }) {
  const hashStarts = (start) => page.evaluate((text) => location.hash.startsWith(text), start);
  const openAt = async (address) => { await page.evaluate((to) => { location.hash = to; }, address); await settle(); };
  const spots = atlas.locator(".spot"), ids = await page.evaluate(() => [...document.querySelectorAll(".region")].map((region) => region.style.gridArea.split("/")[0].trim()));
  if ((await spots.count()) !== ids.length) problem("the groups view does not show every region");
  const tight = () => spots.evaluateAll((nodes) => {
    const seen = nodes.filter((node) => !node.classList.contains("gone")), boxes = seen.map((node) => node.getBoundingClientRect());
    return {
      cut: seen.filter((node) => node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent),
      overlaps: boxes.filter((a, i) => boxes.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length,
    };
  });
  const boxesOverlap = await atlas.locator(".grp").evaluateAll((nodes) => {
    const boxes = nodes.map((node) => node.getBoundingClientRect());
    return boxes.filter((a, i) => boxes.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length;
  });
  if (boxesOverlap > 0) problem(`${boxesOverlap} groups overlap another in the groups view`);
  const whole = await tight();
  if (whole.cut.length > 0) problem(`text cut off in the groups view of: ${whole.cut.join(", ")}`);
  if (whole.overlaps > 0) problem(`${whole.overlaps} tiles overlap in the groups view`);
  for (const id of ids) {
    await openAt(`#around/${id}`);
    const around = await tight();
    if (around.overlaps > 0) problem(`${around.overlaps} tiles overlap around ${id}`);
    if (around.cut.length > 0) problem(`text cut off around ${id} in: ${around.cut.join(", ")}`);
  }
  await openAt("");
  await spots.first().click();
  await settle();
  if (!(await hashStarts("#around/"))) problem("a tap on a region in the groups view does not put it in the middle");
  await atlas.locator(".spot.mid").click();
  await settle();
  if (!(await hashStarts("#region/"))) problem("a tap on the region in the middle does not open it");
  await page.goBack();
  await settle();
  await page.goBack();
  await settle();
  if ((await atlas.count()) === 0 || (await page.evaluate(() => location.hash.length > 1))) problem("the browser's Back does not return to the groups view");

  // Zooming goes by steps, one to a gesture: in on a tile opens that region where its diagrams can be read, out of
  // the region goes back to it among what it meets, and out of that to all the groups.
  const pause = () => page.waitForTimeout(1100);
  await spots.first().hover();
  await page.mouse.wheel(0, -120);
  await pause();
  if (!(await hashStarts("#region/"))) problem("zooming in on a tile in the groups view does not open its region");
  else if ((await page.locator("#map.far").count()) > 0) problem("a region opened by zooming in on its tile is left too small to read");
  // An open region is drawn alone: the others are a tap away down the sides of the pane, not blocks beside it.
  const drawn = await page.locator(".region").evaluateAll((regions) => regions.filter((region) => getComputedStyle(region).visibility !== "hidden").length);
  if (drawn !== 1) problem(`an open region is drawn with ${drawn - 1} other regions beside it`);
  // A tap on one of them opens that region in its place: it does not go back to what the first one meets.
  const beside = page.locator("#atlas .spot:not(.gone)").first();
  if ((await beside.count()) > 0) {
    const from = await page.evaluate(() => location.hash);
    await beside.click();
    await page.waitForTimeout(900);
    const to = await page.evaluate(() => location.hash);
    if (!to.startsWith("#region/") || to === from) problem(`a tap on a region beside an open one went to ${to || "the whole map"}, not into that region`);
    await page.goBack();
    await page.waitForTimeout(900);
  }
  const sides = await tight();
  if (sides.overlaps > 0) problem(`${sides.overlaps} of an open region's links overlap down the sides of the pane`);
  for (let i = 0; i < 4 && !(await hashStarts("#around/")); i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(150); }
  await pause();
  if (!(await hashStarts("#around/"))) problem("zooming out of a region does not go back to it among what it meets");
  await page.mouse.wheel(0, 400);
  await pause();
  if (await page.evaluate(() => location.hash.length > 1)) problem("zooming out of one region and what it meets does not go back to all the groups");
  await openAt("");

  // The key 0 leaves an open region for all the groups, as the button does.
  await openAt(`#region/${ids[0]}`);
  await page.locator("#map").focus();
  await page.keyboard.press("0");
  await settle();
  if (await page.evaluate(() => location.hash.length > 1)) problem("the key 0 inside a region does not go to all the groups");

  // Two fingers step as the wheel does: apart on one region's view opens it, together goes back to all the groups.
  for (const [from, to, start, does] of [[30, 200, "#region/", "apart does not open the region in the middle"], [200, 30, "", "together does not go back to all the groups"]]) {
    await openAt(`#around/${ids[0]}`);
    await pinch(page, from, to);
    await settle();
    if (!(start ? await hashStarts(start) : await page.evaluate(() => location.hash.length < 2))) problem(`two fingers moved ${does}`);
  }

  // The page of a link draws that link between its two regions.
  const link = await page.evaluate(() => [...document.querySelectorAll('#side a[href^="#link/"]')].map((a) => a.getAttribute("href")).find((href) => { const [, from, to] = href.split("/"); return from !== to; }));
  if (link) {
    await openAt(link);
    const lines = await page.locator("#wires path").evaluateAll((paths) => paths.filter((path) => path.checkVisibility()).length);
    if (lines !== 1) problem(`the page of one link (${link}) draws ${lines} links`);
  }
  await openAt("");
}

/** Two fingers on the middle of the map, moved from one distance to another. */
async function pinch(page, from, to) {
  const { x, y } = await page.locator("#map").evaluate((map) => { const box = map.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; });
  const touch = await page.context().newCDPSession(page);
  const at = (apart) => [{ x: x - apart, y, id: 1 }, { x: x + apart, y, id: 2 }];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
  for (let i = 1; i <= 8; i++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from + (to - from) * i / 8) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Someone who asked for less motion gets none: nothing on the map is given a transition. */
async function checkCalm(page, problem) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const moving = await page.evaluate(() => [...document.querySelectorAll("#map, #map *")].filter((node) => getComputedStyle(node).transitionDuration.split(",").some((time) => parseFloat(time) > 0)).length);
  if (moving > 0) problem(`${moving} parts of the map still move for someone who asked for less motion`);
  await page.emulateMedia({ reducedMotion: null });
}

/** The map: every address opens, search finds what the files hold, views can be shared and left, and text can be read. */
async function checkMap(page, name) {
  const requests = [];
  page.on("request", (request) => { if (!request.url().startsWith("file:")) requests.push(request.url()); });
  const problem = (text) => problems.push(`${name}: ${text}`);
  // Waits out a flight of the map, then whatever is still moving: a busy machine runs behind the clock.
  const settle = async () => {
    await page.waitForTimeout(450);
    await page.evaluate(() => Promise.all(document.getAnimations().map((moving) => moving.finished.catch(() => null))));
  };
  const heading = () => page.locator("#side h1").innerText();
  const search = async (text) => { await page.fill("#q", text); return page.locator("#side").innerText(); };
  await settle();

  const cut = await page.locator("button.over").evaluateAll((blocks) => blocks.filter((block) => {
    const label = block.firstElementChild, outer = block.getBoundingClientRect(), lines = [...block.children].map((line) => line.getBoundingClientRect());
    return label.scrollWidth > label.clientWidth + 1 || lines.some((line) => line.right > outer.right + 1 || line.bottom > outer.bottom + 1);
  }).map((block) => block.firstElementChild.textContent));
  if (cut.length > 0) problem(`text cut off in the whole-map view of: ${cut.join(", ")}`);
  const across = await page.evaluate(linksAcrossRegions);
  if (across > 0) problem(`${across} links are drawn across a region`);

  const { visited, wrong } = await page.evaluate(visitAll);
  for (const line of wrong.slice(0, 10)) problem(line);

  // Search: every cited file and a sample of ids are found, and finding nothing is never shown as a clean bill.
  const { files, refs } = await page.evaluate(() => self.__map);
  for (const file of files.slice(0, 40)) if (!(await search(file)).includes("Files (")) problem(`search does not find the file ${file}`);
  for (const ref of refs.filter((_, i) => i % Math.ceil(refs.length / 20) === 0)) if (!(await search(ref)).includes("Rules and moves (1)")) problem(`search does not find ${ref}`);
  if (!(await search("zzzz")).includes("Nothing here names it")) problem("a search that finds nothing does not say so");
  await page.fill("#q", "");

  const atlas = page.locator("#atlas:not([hidden])"), grouped = (await atlas.count()) > 0;
  await settle(); // The search just cleared, and its tiles go back to their groups.
  if (grouped) await checkGroups(page, atlas, { problem, settle });
  await checkCalm(page, problem);

  // Opening a region from the map gives an address that survives a reload, and the browser's Back leaves it.
  // Where the groups view is the whole map, the blocks are under it: the region is opened by its address.
  const home = await heading();
  const shown = grouped
    ? await page.evaluate(() => { location.hash = `#region/${document.querySelector(".region").style.gridArea.split("/")[0].trim()}`; return true; })
    : await page.locator("button.over").first().click({ timeout: 5000 }).then(() => true, () => false);
  if (!shown) { problem("after every address was opened, the whole map no longer shows its regions"); return; }
  await settle();
  const opened = await heading();
  if (opened === home) problem("a region cannot be opened from the map");
  await page.reload();
  await settle();
  if ((await heading()) !== opened) problem("reloading an opened region loses the place");
  await page.goBack();
  await settle();
  if ((await heading()) !== home) problem("the browser's Back does not return to the whole map");

  // Diagrams: text of at least 11 pixels once a thing is open, and a tap on a label reaches that label.
  const cards = page.locator(".card"), things = await cards.count();
  for (let i = 0; i < things; i++) {
    const thing = await cards.nth(i).locator("h3").textContent();
    await page.evaluate((address) => { location.hash = address; }, `#name/${encodeURIComponent(thing)}`);
    await settle();
    const { smallest, covered } = await cards.nth(i).evaluate((card) => {
      const texts = [...card.querySelectorAll("svg text")], pane = document.getElementById("map").getBoundingClientRect();
      const hidden = [...card.querySelectorAll(".arr")].filter((arrow) => {
        const box = arrow.querySelector(".p").getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
        const top = document.elementFromPoint(x, y);
        return x > pane.left && x < pane.right && y > pane.top && y < pane.bottom && !arrow.contains(top) && !top?.closest("#ctl");
      });
      const scale = card.getBoundingClientRect().width / card.offsetWidth;
      return { smallest: Math.min(...texts.map((text) => parseFloat(getComputedStyle(text).fontSize) * scale)), covered: hidden.length };
    });
    if (smallest < 11) problem(`${thing}: diagram text is ${smallest.toFixed(1)} pixels`);
    if (covered > 0) problem(`${thing}: ${covered} arrow labels are covered by something else`);
  }
  if (requests.length > 0) problem(`the page asked the network for ${requests[0]}`);
  console.log(`${name}: ${visited} addresses, ${files.length} files, ${refs.length} rules and moves, ${things} diagrams`);
}

const browser = await chromium.launch();
const problems = [];
/** Opens the page at one size and checks it as a map or as a change page. */
async function checkAt(name, viewport, { mapOnly = false } = {}) {
  const page = await (await browser.newContext({ viewport, hasTouch: true })).newPage();
  page.on("pageerror", (error) => problems.push(`${name}: script error: ${error.message}`));
  await page.goto(pathToFileURL(resolve(target)).href);
  if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) problems.push(`${name}: the page scrolls sideways`);

  if (await page.$("#map")) { await checkMap(page, name); return; }
  if (mapOnly) return;
  const signals = await page.$$("button.signal");
  for (const [i, signal] of signals.entries()) {
    const expects = Number(((await signal.$eval(".n", (n) => n.textContent).catch(() => "0")).match(/\d+/) ?? ["0"])[0]);
    await signal.click();
    const rows = await signal.evaluate((head) => head.nextElementSibling?.querySelectorAll(".st").length ?? 0);
    if (expects > 0 && rows === 0) problems.push(`${name}: signal ${i + 1} opens to nothing`);
    if (!(await signal.evaluate((head) => [head, head.nextElementSibling].some((part) => part?.matches(".open, .st") && part.getClientRects().length > 0 && (!part.matches(".st") || part.querySelector(".ev")?.getClientRects().length > 0))))) problems.push(`${name}: a tap on signal ${i + 1} shows nothing more`);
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
// Phone and desktop both give the map a narrow pane; the wide size gives it room for `gridWide` and the groups view, and the
// snug one is close to the smallest pane that shows the groups.
await Promise.all([checkAt("phone", { width: 390, height: 844 }), checkAt("desktop", { width: 1100, height: 900 }), checkAt("wide", { width: 1900, height: 1000 }, { mapOnly: true }), checkAt("snug", { width: 1340, height: 790 }, { mapOnly: true })]);
await browser.close();
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
