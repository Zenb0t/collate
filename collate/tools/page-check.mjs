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
  // The lines let a pointer through, so they are made solid while the page is asked what lies on top along each of them.
  const struck = await atlas.evaluate((node) => {
    const lines = node.querySelector("#spokes"), paths = [...lines.querySelectorAll("path")], boxes = [...node.querySelectorAll(".grp")].map((box) => box.getBoundingClientRect());
    lines.style.pointerEvents = "auto";
    for (const path of paths) path.style.pointerEvents = "stroke";
    const showsInABox = (path) => Array.from({ length: 41 }, (_, i) => path.getPointAtLength(path.getTotalLength() * i / 40).matrixTransform(path.getScreenCTM()))
      .some(({ x, y }) => boxes.some((box) => x > box.left + 2 && x < box.right - 2 && y > box.top + 2 && y < box.bottom - 2) && paths.includes(document.elementFromPoint(x, y)));
    const count = paths.filter(showsInABox).length;
    lines.style.pointerEvents = "";
    for (const path of paths) path.style.pointerEvents = "";
    return count;
  });
  if (struck > 0) problem(`${struck} links are drawn across a group they do not belong to`);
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

/**
 * Arranging a graph and its cards: a card collapses to its head, a state is dragged or moved by the arrow keys with its
 * arrows after it, cards change places, and each of these is undone, put back by Escape and kept over a reload.
 */
async function checkArranging(page, { problem, settle }) {
  const open = async (address) => { await page.evaluate((to) => { location.hash = to; }, address); await settle(); };
  const graph = page.locator("#map .card svg.graph").first(), hash = () => page.evaluate(() => location.hash);
  if ((await graph.count()) === 0) return;
  const cardOf = (at) => page.locator(".cards > .card").nth(at), thing = await cardOf(0).locator("h3").textContent();
  const whereabouts = () => graph.evaluate((svg) => JSON.stringify([...svg.querySelectorAll(".st,.end")].map((node) => node.getAttribute("transform"))));
  const arrows = () => graph.evaluate((svg) => JSON.stringify([...svg.querySelectorAll(".edge")].map((edge) => edge.getAttribute("d"))));
  const undo = async () => { await page.keyboard.press("Control+z"); await settle(); };
  await open(`#name/${encodeURIComponent(thing)}`);

  // Collapsing.
  const toggle = cardOf(0).locator("header .fold");
  await toggle.click();
  if (await graph.isVisible()) problem(`${thing}: collapsing its card leaves the graph showing`);
  if (!(await cardOf(0).locator("h3").isVisible())) problem(`${thing}: a collapsed card loses its name`);
  if ((await toggle.getAttribute("aria-expanded")) !== "false") problem(`${thing}: a collapsed card is announced as open`);
  await undo();
  if (!(await graph.isVisible())) problem(`${thing}: undo does not open a collapsed card`);

  const [arranging, zooming] = [await page.locator("#edit").boundingBox(), await page.locator("#ctl").boundingBox()];
  if (arranging.x + arranging.width > zooming.x && arranging.y + arranging.height > zooming.y) problem("the arranging and zoom controls lie over each other");

  // An address that points into a collapsed card opens it.
  await toggle.click();
  await open("");
  await open(`#name/${encodeURIComponent(thing)}`);
  if (!(await graph.isVisible())) problem(`${thing}: its address does not open its collapsed card`);

  // A state that is in the pane and that nothing lies over, to be dragged.
  const built = await whereabouts(), builtArrows = await arrows(), address = await hash();
  const grip = await graph.evaluate((svg) => {
    const pane = document.getElementById("map").getBoundingClientRect();
    for (const node of svg.querySelectorAll(".st")) {
      const box = node.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (x > pane.left + 50 && x < pane.right - 90 && y > pane.top + 50 && y < pane.bottom - 90 && node.contains(document.elementFromPoint(x, y))) return { x, y };
    }
    return null;
  });
  if (!grip) problem(`${thing}: no state can be reached with a pointer`);
  else {
    const drag = async () => { await page.mouse.move(grip.x, grip.y); await page.mouse.down(); await page.mouse.move(grip.x + 20, grip.y + 14, { steps: 4 }); await page.mouse.move(grip.x + 38, grip.y + 33, { steps: 4 }); };
    await drag();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    if ((await whereabouts()) !== built) problem(`${thing}: Escape does not put back a state being dragged`);
    await drag();
    await page.mouse.up();
    await settle();
    const moved = await whereabouts();
    if (moved === built) problem(`${thing}: a state cannot be dragged`);
    if ((await arrows()) === builtArrows) problem(`${thing}: the arrows do not follow a state that is dragged`);
    if ((await hash()) !== address) problem(`${thing}: dragging a state opens it as a tap does`);
    await page.reload();
    await settle();
    if ((await whereabouts()) !== moved) problem(`${thing}: a state that was moved goes back on a reload`);
    await page.locator("#reset").click();
    await settle();
    if ((await whereabouts()) !== built) problem(`${thing}: Reset does not put the states back`);

    // A map that was rebuilt since: what was saved names things that are gone and misses a state.
    await page.evaluate((name) => localStorage.setItem(`collate:arrangement:${location.pathname}`, JSON.stringify({
      places: { [name]: [300, 200, { gone: [20, 20] }], Gone: [300, 200, { new: [20, 20] }] }, order: { gone: [name] }, collapsed: ["Gone"],
    })), thing);
    await page.reload();
    await settle();
    if ((await whereabouts()) !== built) problem(`${thing}: a layout saved before a rebuild spoils the graph`);

    // A hand that shakes while it clicks still opens the state.
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 2, grip.y + 1);
    await page.mouse.up();
    await settle();
    if ((await whereabouts()) !== built) problem(`${thing}: a click that shakes moves the state`);
    if ((await hash()) === address) problem(`${thing}: a click that shakes does not open the state`);
    await open(address);

    // A swipe that starts on a state moves the map: only a touch that rests first picks the state up.
    const touch = await page.context().newCDPSession(page), finger = (x, y) => [{ x, y, id: 1 }], before = await page.locator("#world").getAttribute("style");
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: finger(grip.x, grip.y) });
    for (let i = 1; i <= 5; i++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: finger(grip.x + 8 * i, grip.y) });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    if ((await whereabouts()) !== built) problem(`${thing}: a swipe across a state moves the state`);
    if ((await page.locator("#world").getAttribute("style")) === before) problem(`${thing}: a swipe that starts on a state does not move the map`);

    // A finger never rests quite still: it trembles by a pixel or two, and still picks the state up. Then it is put down.
    await open("");
    await open(address); // The swipe moved the map: this brings the state back to where the finger comes down.
    const send = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : finger(x, y) });
    await send("touchStart", grip.x, grip.y);
    for (let i = 1; i <= 10; i++) { await send("touchMove", grip.x + (i % 2 ? 2 : -1), grip.y + (i % 3 ? 1 : -1)); await page.waitForTimeout(40); }
    for (let i = 1; i <= 6; i++) await send("touchMove", grip.x + 6 * i, grip.y + 5 * i);
    await send("touchEnd");
    await settle();
    if ((await whereabouts()) === built) problem(`${thing}: a finger that rests on a state cannot move it`);
    await undo();
    if ((await whereabouts()) !== built) problem(`${thing}: undo does not put back a state moved by a finger`);
  }

  // The keyboard moves what has the focus, and the panel has a button for each way.
  await graph.locator(".st").first().focus();
  await page.keyboard.press("ArrowDown");
  if ((await whereabouts()) === built) problem(`${thing}: the arrow keys do not move a state that has the focus`);
  await undo();
  if ((await whereabouts()) !== built) problem(`${thing}: undo does not put back a state moved by the arrow keys`);

  // Cards change places by their handle and by the keyboard, where a region has more than one.
  const crowded = page.locator(".cards:has(> .card + .card)").first();
  if ((await crowded.count()) > 0) {
    const names = () => crowded.locator("> .card h3").allTextContents(), first = (await names())[0];
    await open(`#name/${encodeURIComponent(first)}`);
    const order = await names(), handle = crowded.locator("> .card .grip").first();
    await handle.focus();
    await page.keyboard.press("ArrowRight");
    await settle();
    if ((await names())[1] !== first) problem(`the arrow keys do not move the card of ${first}`);
    if (!(await page.evaluate(() => document.activeElement.matches(".grip")))) problem(`moving the card of ${first} loses the focus`);
    await undo();
    const from = await handle.boundingBox(), over = await crowded.locator("> .card").nth(1).boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(over.x + over.width - 12, over.y + over.height - 12, { steps: 8 });
    await page.mouse.up();
    await settle();
    const dropped = await names();
    if (dropped[0] === first) problem(`the card of ${first} cannot be dragged past the next one`);
    if ([...dropped].sort().join() !== [...order].sort().join()) problem("dragging a card loses or repeats one");
    await undo();
    if ((await names()).join() !== order.join()) problem("undo does not put the cards back in order");
  }
  await open("");
}

/**
 * The style settings: each choice shows at once, names stay readable on any colour in light and in dark, it is kept over
 * a reload, and Reset gives back the design's own.
 */
async function checkStyle(page, { problem, settle }) {
  const look = () => page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    const read = (property, value) => { probe.style[property] = value; return getComputedStyle(probe)[property]; };
    const found = { area: read("color", "var(--c)"), ink: read("color", "var(--ink)"), accent: read("color", "var(--green)"), ground: read("color", "var(--bg)"), corner: read("borderTopLeftRadius", "var(--r-card)"), panel: getComputedStyle(document.getElementById("side")).zoom };
    probe.remove();
    return found;
  });
  const contrast = (a, b) => {
    const [low, high] = [a, b].map((colour) => colour.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4))
      .map(([r, g, b]) => .2126 * r + .7152 * g + .0722 * b).sort((x, y) => x - y);
    return (high + .05) / (low + .05);
  };
  const choose = (choice) => page.locator(`[data-style="${choice}"]`).click();
  const design = await look();
  const lies = () => page.locator("#world").evaluate((world) => world.style.transform);
  await page.evaluate(() => { location.hash = `#region/${document.querySelector(".region").style.gridArea.split("/")[0].trim()}`; });
  await settle();
  const before = await lies();
  await page.locator("#style").click();
  await settle();
  if ((await lies()) !== before) problem("style: opening the settings moves the map away from what was open");
  const isOn = () => page.locator("#style").getAttribute("aria-pressed"), address = () => page.evaluate(() => location.hash);
  if ((await isOn()) !== "true") problem("style: the button does not show that the settings are open");
  await page.locator("#style").click();
  await settle();
  if (!(await address()).startsWith("#region/") || (await isOn()) === "true") problem("style: a second tap on the button does not close the settings and go back to what was open");
  if ((await lies()) !== before) problem("style: closing the settings moves the map");
  await page.evaluate(() => { location.hash = "#style"; });
  await settle();
  for (const theme of ["light", "dark"]) {
    await choose(`theme:${theme}`);
    for (const colour of ["#000000", "#ffffff", "#0000ff", "#ffff00", "#7f7f7f"]) {
      await page.locator("#own").evaluate((input, value) => { input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); }, colour);
      const { area, ink, accent, ground } = await look();
      if (contrast(area, ink) < 4.5) problem(`style: names are hard to read on ${colour} in ${theme}`);
      if (contrast(accent, ground) < 4.5) problem(`style: marks in ${colour} are hard to see in ${theme}`);
    }
  }
  for (const choice of ["hue:coral", "corners:square", "reading:large", "motion:none"]) await choose(choice);
  const chosen = await look();
  for (const part of ["area", "corner", "panel"]) if (chosen[part] === design[part]) problem(`style: a choice does not change the ${part}`);
  if ((await page.locator('[data-style="hue:coral"]').getAttribute("aria-pressed")) !== "true") problem("style: the chosen colour is not marked");
  await page.reload();
  await settle();
  if (JSON.stringify(await look()) !== JSON.stringify(chosen)) problem("style: what was chosen is lost on a reload");
  await page.locator("#unstyle").click();
  if (JSON.stringify(await look()) !== JSON.stringify(design)) problem("style: Reset does not give back the design's own");
  await page.evaluate(() => { location.hash = ""; });
  await settle();
}

/** What a control owes everyone: a name, an id of its own, and room for a finger or a pointer. */
async function checkControls(page, problem) {
  const { nameless, repeated, small } = await page.evaluate(() => {
    const seen = [...document.querySelectorAll("button, a[href], input, [role=link]")].filter((node) => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    const nameOf = (node) => node.getAttribute("aria-label") || node.textContent.trim() || node.labels?.[0]?.textContent;
    return {
      nameless: seen.filter((node) => !nameOf(node)).length, repeated: ids.filter((id, i) => ids.indexOf(id) !== i),
      small: seen.filter((node) => { const box = node.getBoundingClientRect(); return node.matches(".btn") && (box.width < 24 || box.height < 24); }).map(nameOf),
    };
  });
  if (nameless > 0) problem(`${nameless} controls have no name`);
  if (repeated.length > 0) problem(`ids used twice: ${repeated.join(", ")}`);
  if (small.length > 0) problem(`controls smaller than 24 pixels: ${[...new Set(small)].slice(0, 5).join(", ")}`);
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
  // Waits until the map has stopped flying, then for whatever is still moving: a busy machine runs behind the clock.
  const settle = async () => {
    const lies = () => page.locator("#world").evaluate((world) => world.style.transform);
    await page.waitForTimeout(300);
    for (let was = null, now = await lies(); was !== now; now = await lies()) { was = now; await page.waitForTimeout(120); }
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
  await checkStyle(page, { problem, settle });
  await checkControls(page, problem);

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
  const cards = page.locator(".cards > .card"), things = await cards.count();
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
  await checkControls(page, problem);
  await checkArranging(page, { problem, settle });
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

  page.setDefaultTimeout(5000);
  if (await page.$("#map")) { await checkMap(page, name).catch((error) => problems.push(`${name}: the check could not go on: ${error.message.split("\n").slice(0, 3).join(" ")}`)); return; }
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
