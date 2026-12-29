#!/usr/bin/env node
// Builds two maps of made-up content that hold what the example is too small for: an area with several graphs, whose
// cards can change places, and a map of 33 areas in seven groups. For checking the map page, never for shipping.
// Usage: node dev/test-maps.mjs <empty folder>   Writes <folder>/graphs and <folder>/large, each with a docs/domain/map.html
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAP_TOOL = fileURLToPath(new URL("../collate/tools/map.mjs", import.meta.url));
const code = { file: "src/sales.ts", lines: "1-9", says: "made up" };
const range = (length, of) => Array.from({ length }, (_, i) => of(i));
const inRows = (items, width) => range(Math.ceil(items.length / width), (row) => range(width, (i) => items[row * width + i] ?? "."));
const areasOf = (rows) => rows.map((row) => `"${row.join(" ")}"`).join(" ");

/** One described area whose things each go through their states in a line, beside an area that is only named. */
function severalGraphs() {
  const things = Object.entries({
    Order: ["draft", "sent", "accepted", "shipped", "cancelled"], Quote: ["draft", "sent", "approved"],
    Shipment: ["packed", "on the way", "delivered", "returned"], Payment: ["due", "paid"],
  }).map(([name, states]) => ({ name, states }));
  const steps = things.flatMap(({ name, states }) => states.map((to, i) => ({ thing: name, from: states[i - 1] ?? "new", to })));
  const events = steps.map(({ thing, from, to }, i) => ({
    id: `${thing}-${to}`.toLowerCase().replaceAll(" ", "-"), verb: to, when: `The ${thing} is ${to}`, who: "someone", thing, requires: [],
    produces: [{ id: `S${i + 1}`, text: `The ${thing} becomes ${to}.`, status: "observed", code }],
    moves: [{ id: `M${i + 1}`, thing, from, to, status: "observed", code }],
  }));
  const links = { Payment: [{ to: "Invoice", how: "pays" }] };
  return {
    "sales.json": { area: "Sales", commit: "abc1234", paths: ["src"], things: things.map((thing) => ({ ...thing, meaning: `One ${thing.name}.` })), events },
    "index.json": { commit: "abc1234", outside: [], things: [...things.map((thing) => ({ ...thing, area: "sales", links: links[thing.name] ?? [] })), { name: "Invoice", area: "money", states: ["open"] }] },
    "map.json": { groups: [{ name: "Selling", regions: ["sales"] }, { name: "Money", regions: ["money"] }] },
  };
}

/** Many areas, none of them described, with one that nearly all the others meet. */
function manyAreas() {
  const sizes = [5, 5, 5, 5, 5, 4, 4], names = ["Orders", "Price lists", "Stock counting", "Delivery planning"];
  const ids = range(sizes.reduce((sum, size) => sum + size), (i) => `r${i}`), startOf = (n) => sizes.slice(0, n).reduce((sum, size) => sum + size, 0);
  const busy = range(26, (i) => [i + 1, 0]), spread = range(100, (i) => [(i * 7 + 3) % ids.length, (i * 13 + 5) % ids.length]).filter(([from, to]) => from !== to);
  return {
    "index.json": { things: [], outside: [] },
    "map.json": {
      regions: ids.map((id, i) => ({ id, name: `${names[i % names.length]} ${i}` })),
      groups: sizes.map((size, n) => ({ name: `Stage ${n + 1}`, regions: ids.slice(startOf(n), startOf(n) + size) })),
      links: [...busy, ...spread].map(([from, to]) => ({ from: ids[from], to: ids[to], text: "", why: "Made up." })),
      grid: { areas: areasOf(inRows(ids, 3)), columns: "900px 900px 900px" },
      gridWide: { areas: areasOf(inRows(ids, 7)), columns: Array(7).fill("760px").join(" ") },
    },
  };
}

function build(root, files) {
  const folder = join(root, "docs/domain");
  mkdirSync(folder, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), JSON.stringify(content, null, 1));
  execFileSync(process.execPath, [MAP_TOOL, "--root", root], { stdio: "inherit" });
}

const target = process.argv[2];
if (!target) { console.error("usage: node dev/test-maps.mjs <empty folder>"); process.exit(2); }
build(resolve(target, "graphs"), severalGraphs());
build(resolve(target, "large"), manyAreas());
