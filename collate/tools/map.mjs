#!/usr/bin/env node
// Builds docs/domain/map.html: one zoomable page of the whole domain, from the index, the area files and the
// glossary. docs/domain/map.json is optional and holds only what a person or the model decides; everything it
// leaves out is worked out here. Fails if a link or finding names an id that does not exist.
// Usage: node map.mjs [--root <repository folder, default .>]
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { commitsSince, dateOf } from "./history.mjs";
import { args, readJson } from "./lib.mjs";

const { named } = args(process.argv.slice(2));
const root = typeof named.root === "string" ? named.root : ".";
const dir = join(root, "docs", "domain");
const optional = (path, empty) => (existsSync(path) ? readJson(path) : empty);
const index = optional(join(dir, "index.json"), { things: [], outside: [] });
const chosen = optional(join(dir, "map.json"), {});
const SKIP = new Set(["index.json", "map.json"]);
const problems = [];
const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/^(\d)/, "r$1") || "r";
const title = (text) => String(text).replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());

/** The area files as the page reads them: every list present, every event with a verb. */
function readAreas() {
  const areas = {};
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json") && !SKIP.has(n)).sort()) {
    const area = readJson(join(dir, name));
    areas[name.replace(/\.json$/, "")] = {
      area: area.area, commit: area.commit, paths: area.paths ?? [], things: area.things ?? [],
      since: commitsSince(root, area.commit, area.paths), behind: Boolean(index.commit && area.commit !== index.commit),
      events: (area.events ?? []).map((event) => ({
        ...event, verb: event.verb ?? String(event.id ?? "").split(/[-_\s]+/).pop(), who: event.who ?? "",
        requires: event.requires ?? [], produces: event.produces ?? [], moves: event.moves ?? [],
      })),
      invariants: area.invariants ?? [], crossCutting: area.crossCutting ?? [], questions: area.questions ?? [],
    };
  }
  return areas;
}

/** The change files, newest first: what each did, the ids behind it, and its page where one was built. */
function readChanges() {
  const folder = join(dir, "changes");
  if (!existsSync(folder)) return [];
  const signalOf = (signal, decide) => ({ text: signal.text, why: signal.why ?? "", ids: signal.ids ?? [], decide });
  return readdirSync(folder).filter((name) => name.endsWith(".json")).sort().map((name) => {
    const change = readJson(join(folder, name)), base = name.replace(/\.json$/, "");
    const key = Object.keys(areas).find((area) => areas[area].area === change.area || base === `${change.to}-${area}`);
    return {
      key, from: change.from, to: change.to, title: change.title ?? "", date: dateOf(root, change.to),
      page: existsSync(join(folder, `${base}.html`)) ? `changes/${encodeURIComponent(base)}.html` : null,
      latest: key !== undefined && areas[key].commit === change.to,
      signals: [...(change.decide ?? []).map((s) => signalOf(s, true)), ...(change.changed ?? []).map((s) => signalOf(s, false))],
    };
  }).filter((change) => change.key !== undefined)
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || Number(b.latest) - Number(a.latest));
}

/** GLOSSARY.md as { term: { n, d, q } }: a bold term on its own line, its definition below; terms under "Open" carry a question. */
function readGlossary() {
  const path = join(root, "GLOSSARY.md");
  if (!existsSync(path)) return {};
  const terms = {};
  let open = false, current = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (/^#{1,6}\s/.test(line)) { open = /^#{1,6}\s+Open\b/i.test(line); current = null; continue; }
    const head = /^\*\*(.+?)\*\*:?\s*(.*)$/.exec(line.trim());
    if (head) { current = { n: head[1], d: head[2] }; terms[head[1].toLowerCase()] = current; continue; }
    if (!current || !line.trim() || /^_Avoid_/.test(line.trim())) continue;
    if (open) current.q = `${current.q ?? ""} ${line.trim()}`.trim(); else current.d = `${current.d} ${line.trim()}`.trim();
  }
  return terms;
}

/** One region per area the index or the files name, one for things in no area, one for outside systems. */
function regionsOf(areas) {
  const regions = Object.entries(areas).map(([key, area]) => ({ id: slug(key), name: area.area ?? title(key), area: key }));
  for (const thing of index.things ?? []) {
    const id = thing.area ? slug(thing.area) : "unplaced";
    if (!regions.some((region) => region.id === id)) regions.push({ id, name: thing.area ? title(thing.area) : "Not placed" });
  }
  if ((index.outside ?? []).length > 0) regions.push({ id: "outside", name: "Outside systems" });
  // Described regions first, then the ones the index links them to, so neighbours on the map are neighbours in the domain.
  const regionOf = (name) => (index.things ?? []).find((thing) => thing.name === name)?.area;
  const near = new Map(regions.map((region) => [region.id, new Set()]));
  for (const thing of index.things ?? []) for (const link of thing.links ?? []) {
    const from = thing.area ? slug(thing.area) : "unplaced";
    const to = (index.outside ?? []).some((system) => system.name === link.to) ? "outside" : regionOf(link.to) ? slug(regionOf(link.to)) : null;
    if (to && near.has(from) && near.has(to) && from !== to) { near.get(from).add(to); near.get(to).add(from); }
  }
  const ordered = [];
  const visit = (region) => {
    if (ordered.includes(region)) return;
    ordered.push(region);
    for (const id of near.get(region.id)) visit(regions.find((other) => other.id === id));
  };
  for (const region of [...regions.filter((r) => r.area), ...regions.filter((r) => !r.area)]) visit(region);
  return ordered;
}

/** The area that shows a thing two areas describe: the one that owns it fully, else the one the index names. */
function homesOf(areas) {
  const home = {};
  const holders = new Map();
  for (const [key, area] of Object.entries(areas)) for (const thing of area.things) holders.set(thing.name, [...(holders.get(thing.name) ?? []), { key, thing }]);
  for (const [name, list] of holders) {
    if (list.length < 2) continue;
    const indexed = (index.things ?? []).find((thing) => thing.name === name)?.area;
    home[name] = (list.find((entry) => entry.thing.owned !== "partly") ?? list.find((entry) => entry.key === indexed) ?? list[0]).key;
  }
  return home;
}

const movesOfThing = (areas, name) => Object.values(areas).flatMap((area) => area.events).flatMap((event) => event.moves.filter((move) => move.thing === name));

/** States in the order a walk from "new" reaches them, and the moves that first reached each. */
function walk(states, moves) {
  const order = [], tree = [], seen = new Set(["new"]);
  for (let queue = ["new"]; queue.length > 0;) {
    const from = queue.shift();
    for (const move of moves.filter((m) => m.from === from && !seen.has(m.to))) { seen.add(move.to); order.push(move.to); tree.push(`${from}>${move.to}`); queue.push(move.to); }
  }
  for (const state of [...states, ...moves.flatMap((m) => [m.from, m.to])]) if (!seen.has(state)) { seen.add(state); order.push(state); }
  return { order, tree };
}

/** Where each state sits when nobody placed it: rows of four, snaking, so neighbours in the walk stay neighbours. */
function placeStates(states, moves) {
  const { order } = walk(states, moves);
  const START = 90;
  const cells = order.filter((state) => state !== "deleted");
  const perRow = cells.length <= 5 ? Math.max(cells.length, 1) : 4;
  const column = Math.max(150, ...cells.map((state) => (state.length * 3.9 + 13) * 2 + 80));
  const rows = Math.max(1, Math.ceil(cells.length / perRow));
  const at = { new: [24, 60] };
  cells.forEach((state, i) => {
    const row = Math.floor(i / perRow), slot = i % perRow, col = row % 2 === 0 ? slot : perRow - 1 - slot;
    at[state] = [START + column * col + column / 2, 60 + 190 * row + (slot % 2 === 1 ? 70 : 0)];
  });
  const width = START + column * perRow + 60, height = 60 + 190 * (rows - 1) + 70 + 80;
  at.deleted = [width - 24, height - 30];
  return [width, height, at];
}

/** Whether the label of a straight arrow, at its middle, would land on a state other than its two ends. */
function labelOnState(pair, at) {
  const [from, to] = pair.split(">");
  if (from === to) return false;
  const middle = [(at[from][0] + at[to][0]) / 2, (at[from][1] + at[to][1]) / 2];
  return Object.entries(at).some(([state, [x, y]]) => state !== from && state !== to && state !== "new" && state !== "deleted"
    && Math.abs(middle[0] - x) < state.length * 3.9 + 13 + 30 && Math.abs(middle[1] - y) < 15 + 14);
}

const areas = readAreas();
const glossary = readGlossary();
const regions = chosen.regions ?? regionsOf(areas);
const home = { ...homesOf(areas), ...(chosen.home ?? {}) };
for (const key of Object.keys(areas)) if (!regions.some((region) => region.area === key)) problems.push(`area ${key} has no region`);
for (const region of regions) if (region.area && !areas[region.area]) problems.push(`region ${region.id} names area ${region.area}, which has no file`);
const regionOfThing = (name) => {
  const described = Object.entries(areas).find(([key, area]) => (home[name] ?? key) === key && area.things.some((thing) => thing.name === name));
  if (described) return regions.find((region) => region.area === described[0])?.id;
  const listed = (index.things ?? []).find((thing) => thing.name === name);
  if (listed) return listed.area ? slug(listed.area) : "unplaced";
  return (index.outside ?? []).some((system) => system.name === name) ? "outside" : undefined;
};

// Places and the drawn path: taken from map.json where given, worked out otherwise.
const places = { ...(chosen.places ?? {}) }, draw = { ...(chosen.draw ?? {}) };
for (const area of Object.values(areas)) for (const thing of area.things) {
  const moves = movesOfThing(areas, thing.name), states = thing.states ?? [];
  const needed = new Set([...states, ...moves.flatMap((m) => [m.from, m.to])]);
  const given = places[thing.name];
  if (!given || [...needed].some((state) => !given[2]?.[state])) {
    if (given) console.log(`note: ${thing.name}: map.json places it but misses a state, so it was laid out again`);
    places[thing.name] = placeStates(states, moves);
  }
  const pairs = new Set(moves.map((m) => `${m.from}>${m.to}`));
  if (!draw[thing.name] && pairs.size > 12) draw[thing.name] = walk(states, moves).tree;
  if (!draw[thing.name] && !given) {
    const clear = [...pairs].filter((pair) => !labelOnState(pair, places[thing.name][2]));
    if (clear.length < pairs.size) draw[thing.name] = clear;
  }
}

// Links between regions: map.json's, else one per pair of regions that the index's links cross.
const links = chosen.links ?? (() => {
  const byPair = new Map();
  for (const thing of index.things ?? []) for (const link of thing.links ?? []) {
    const from = regionOfThing(thing.name), to = regionOfThing(link.to);
    if (!from || !to || from === to) continue;
    const entry = byPair.get(`${from}>${to}`) ?? { from, to, hows: [] };
    entry.hows.push(`${thing.name} → ${link.to}${link.how ? `: ${link.how}` : ""}`);
    byPair.set(`${from}>${to}`, entry);
  }
  return [...byPair.values()].map(({ from, to, hows }) => ({ from, to, text: "", why: hows.join(" · "), ids: [] }));
})();

// Words under each region: the glossary's entries for its things, and the index's names where nothing is described.
const terms = { ...(chosen.terms ?? {}) };
for (const region of regions) {
  if (terms[region.name]) continue;
  const listed = region.id === "outside" ? (index.outside ?? []).map((system) => ({ name: system.name, states: [], note: system.things?.length ? `Meets ${system.things.join(", ")}.` : "" }))
    : (index.things ?? []).filter((thing) => regionOfThing(thing.name) === region.id && !(region.area && areas[region.area].things.some((own) => own.name === thing.name)));
  terms[region.name] = listed.map((thing) => {
    const known = glossary[thing.name.toLowerCase()];
    const seen = (thing.states ?? []).length > 0 ? ` States seen so far, unconfirmed: ${thing.states.join(", ")}.` : "";
    return { n: thing.name, d: `${known?.d ?? thing.note ?? "Named in the index."}${seen}`.trim(), q: known?.q };
  });
}

// Every id a link or a finding names must be in the files.
const ids = new Set();
for (const [key, area] of Object.entries(areas)) {
  for (const event of area.events) for (const kind of ["requires", "produces", "moves"]) for (const item of event[kind]) ids.add(`${key}:${item.id}`);
  for (const item of [...area.invariants, ...area.crossCutting]) ids.add(`${key}:${item.id}`);
}
const findings = chosen.findings ?? [];
for (const link of links) {
  for (const end of [link.from, link.to]) if (!regions.some((region) => region.id === end)) problems.push(`a link names region ${end}, which does not exist`);
  for (const id of link.ids ?? []) if (!ids.has(id)) problems.push(`link ${link.from} → ${link.to} names ${id}, which is in no area file`);
}
for (const finding of findings) for (const id of finding.ids ?? []) if (!ids.has(id)) problems.push(`finding "${finding.text}" names ${id}, which is in no area file`);

// The grid: map.json's, else as square as it comes, described regions wider.
const grid = chosen.grid ?? (() => {
  const columns = Math.max(1, Math.ceil(Math.sqrt(regions.length))), rows = [];
  for (let i = 0; i < regions.length; i += columns) rows.push([...regions.slice(i, i + columns).map((r) => r.id), ...Array(columns).fill(".")].slice(0, columns));
  const widths = Array.from({ length: columns }, (_, c) => (rows.some((row) => regions.find((r) => r.id === row[c])?.area) ? 1200 : 760));
  return { areas: rows.map((row) => `"${row.join(" ")}"`).join(" "), columns: widths.map((w) => `${w}px`).join(" ") };
})();

// Groups: the level above regions, which a pane with room shows as the whole map.
const groups = chosen.groups ?? null;
/** What is wrong with the groups: a shape the page cannot read, a region that does not exist, or one not in exactly one group. */
function problemsInGroups() {
  if (groups === null) return [];
  if (!Array.isArray(groups) || groups.length === 0) return ["groups in map.json must be a list of { name, regions }; leave the key out for none"];
  const shapeless = groups.flatMap((group, n) => (typeof group?.name === "string" && Array.isArray(group.regions) ? [] : [`group ${n + 1} in map.json needs a name and a list of regions`]));
  if (shapeless.length > 0) return shapeless;
  const unknown = groups.flatMap((group) => group.regions.filter((id) => !regions.some((region) => region.id === id)).map((id) => `group "${group.name}" names region ${id}, which does not exist`));
  const uneven = regions.flatMap(({ id }) => {
    const times = groups.flatMap((group) => group.regions).filter((other) => other === id).length;
    return times === 1 ? [] : [`groups in map.json ${times ? `name region ${id} ${times} times` : `leave out region ${id}`}`];
  });
  return [...unknown, ...uneven];
}
problems.push(...problemsInGroups());

// A second grid for a pane wide enough to show the whole map; `grid` is the one a narrow pane runs downwards.
const gridWide = chosen.gridWide ?? null;
/** What is wrong with a grid written by hand: a missing part, a region it leaves out, or a name that is no region. */
function problemsInGrid(key, laid) {
  if (!laid) return [];
  if (typeof laid.areas !== "string" || typeof laid.columns !== "string") return [`${key} in map.json needs both "areas" and "columns", as text`];
  const named = new Set(laid.areas.split(/[\s"]+/).filter((cell) => cell && !/^\.+$/.test(cell)));
  return [
    ...regions.filter(({ id }) => !named.has(id)).map(({ id }) => `${key} in map.json leaves out region ${id}`),
    ...[...named].filter((id) => !regions.some((region) => region.id === id)).map((id) => `${key} in map.json names region ${id}, which does not exist`),
  ];
}
problems.push(...problemsInGrid("grid", chosen.grid), ...problemsInGrid("gridWide", gridWide));

// How the cards inside a region are arranged: their order, and which start collapsed. The page's "Copy for map.json" writes both.
const order = chosen.order ?? {}, collapsed = chosen.collapsed ?? [];
const drawn = new Set(Object.values(areas).flatMap((area) => area.things.map((thing) => thing.name)));
/** What is wrong with the arrangement: a shape the page cannot read, or a name the map does not have. */
function problemsInArrangement() {
  const isNames = (names) => Array.isArray(names) && names.every((name) => typeof name === "string");
  if (typeof order !== "object" || Array.isArray(order) || !Object.values(order).every(isNames)) return ["order in map.json must give each region a list of things"];
  if (!isNames(collapsed)) return ["collapsed in map.json must be a list of names"];
  const lists = new Set(regions.filter((region) => region.area).map((region) => `${region.id}/events`));
  return [
    ...Object.keys(order).filter((id) => !regions.some((region) => region.id === id)).map((id) => `order in map.json names region ${id}, which does not exist`),
    ...Object.values(order).flat().filter((name) => !drawn.has(name)).map((name) => `order in map.json names ${name}, which no area describes`),
    ...collapsed.filter((name) => !drawn.has(name) && !lists.has(name)).map((name) => `collapsed in map.json names ${name}, which is neither a described thing nor "<region>/events"`),
  ];
}
problems.push(...problemsInArrangement());

if (regions.length === 0) problems.push("nothing to draw: no index.json and no area file");
if (problems.length > 0) { for (const line of problems) console.error(`problem: ${line}`); process.exit(1); }

const described = regions.filter((region) => region.area).length;
// The index's links by name, for "what touches this", and the region each name belongs to.
const connections = (index.things ?? []).flatMap((thing) => (thing.links ?? []).map((link) => ({ from: thing.name, to: link.to, how: link.how ?? "" })));
const known = [...(index.things ?? []), ...(index.outside ?? []), ...Object.values(areas).flatMap((area) => area.things)].map((thing) => thing.name);
const regionByName = Object.fromEntries(known.map((name) => [name, regionOfThing(name)]).filter(([, id]) => id));
const data = {
  headline: chosen.headline ?? null, foot: chosen.foot ?? "",
  grid, gridWide, groups, order, collapsed, regions, links: links.map((link) => ({ ids: [], why: "", ...link })), findings: findings.map((f) => ({ ids: [], why: "", ...f })),
  terms, names: chosen.names ?? {}, wide: chosen.wide ?? [], places, draw, home, where: chosen.where ?? {}, areas,
  connections, regionByName, changes: readChanges(), glossary: Object.values(glossary), source: chosen.source ?? null,
};
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "map-template.html"), "utf8");
const marker = "const DATA = null;";
if (template.split(marker).length !== 2) { console.error("problem: the template's data marker is missing or repeated"); process.exit(1); }
const out = join(dir, "map.html");
writeFileSync(out, template.replace(marker, () => `const DATA = ${JSON.stringify(data).replace(/<\//g, "<\\/")};`));
console.log(`${out}: ${regions.length} regions (${described} described), ${links.length} links, ${findings.length} findings, ${Object.keys(places).length} things drawn`);
