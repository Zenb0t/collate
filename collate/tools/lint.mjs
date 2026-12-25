#!/usr/bin/env node
// Checks an area file's format, that every cited line range exists, and that every quotation is in its file.
// Usage: node lint.mjs docs/domain/<area>.json [--root <repository folder, default .>]
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STATUSES, args, flatten, readJson } from "./lib.mjs";

const { positional, named } = args(process.argv.slice(2));
if (positional.length !== 1) { console.error("usage: node lint.mjs <area.json> [--root <folder>]"); process.exit(2); }
const root = named.root === undefined || named.root === true ? "." : named.root;
const area = readJson(positional[0]);
const problems = [], notes = [];
const squash = (text) => text.replace(/\s+/g, " ").trim();

for (const key of ["area", "commit", "paths", "things", "events"]) if (area[key] === undefined) problems.push(`the file has no "${key}"`);
const states = new Map((area.things ?? []).map((thing) => [thing.name, new Set(thing.states ?? [])]));
const seen = new Set();
const count = (area.events ?? []).reduce((n, e) => n + (e.requires ?? []).length + (e.produces ?? []).length + (e.moves ?? []).length, 0)
  + (area.invariants ?? []).length + (area.crossCutting ?? []).length;
const entries = flatten(area);
if (entries.size !== count) problems.push(`${count - entries.size} ids are used more than once`);

for (const event of area.events ?? []) {
  for (const key of ["id", "when", "who", "thing"]) if (!event[key]) problems.push(`event ${event.id ?? "?"} has no "${key}"`);
  if ((event.moves ?? []).length > 0 && !event.verb) problems.push(`event ${event.id} has moves and no "verb"`);
}

function checkPlace(id, place) {
  if (place.looked) return;
  if (!place.file) return problems.push(`${id}: a code place has no "file"`);
  const path = join(root, place.file);
  if (!existsSync(path)) return problems.push(`${id}: ${place.file} does not exist`);
  const range = /^(\d+)(?:-(\d+))?$/.exec(String(place.lines ?? ""));
  if (!range) return problems.push(`${id}: lines "${place.lines}" of ${place.file} is not a range`);
  const length = readFileSync(path, "utf8").replace(/\n$/, "").split("\n").length;
  const from = Number(range[1]), to = Number(range[2] ?? range[1]);
  if (from < 1 || to < from || to > length) problems.push(`${id}: lines ${place.lines} are outside ${place.file} (${length} lines)`);
}

function checkSource(id, source) {
  if (source.read || source.private) return notes.push(`${id}: the quotation from ${source.file} cannot be checked here`);
  const path = join(root, source.file ?? "");
  if (!source.file || !existsSync(path)) return problems.push(`${id}: document ${source.file} does not exist`);
  if (!squash(readFileSync(path, "utf8")).includes(squash(source.quote ?? ""))) problems.push(`${id}: the quotation is not in ${source.file}`);
}

for (const [id, { item, kind }] of entries) {
  if (!/^[SM]\d+$/.test(id)) problems.push(`${id}: ids are S or M and a number`);
  if (seen.has(id)) problems.push(`${id}: used twice`);
  seen.add(id);
  if (!STATUSES.includes(item.status)) problems.push(`${id}: status "${item.status}" is not one of ${STATUSES.join(", ")}`);
  if (kind === "move") {
    const known = states.get(item.thing);
    if (!known) problems.push(`${id}: thing "${item.thing}" is not in things`);
    else for (const [end, state] of [["from", item.from], ["to", item.to]]) {
      if (!known.has(state) && !(end === "from" && state === "new") && !(end === "to" && state === "deleted")) problems.push(`${id}: state "${state}" is not a state of ${item.thing}`);
    }
  } else if (!item.text) problems.push(`${id}: no text`);
  const places = [item.code ?? []].flat(), sources = [item.document ?? []].flat();
  if (["stated+observed", "observed", "contradicted", "unreached"].includes(item.status) && places.length === 0) problems.push(`${id}: status ${item.status} needs code`);
  if (["stated+observed", "stated", "contradicted"].includes(item.status) && sources.length === 0) problems.push(`${id}: status ${item.status} needs a document`);
  if (item.status === "inferred" && !(item.follows ?? []).length && !item.note) problems.push(`${id}: inferred needs "follows" or a note`);
  if ((item.suspect || item.status === "unknown" || item.status === "unreached") && !item.note) problems.push(`${id}: needs a note`);
  for (const other of item.follows ?? []) if (!entries.has(other)) problems.push(`${id}: follows ${other}, which is not in the file`);
  places.forEach((place) => checkPlace(id, place));
  sources.forEach((source) => checkSource(id, source));
}

// Each thing: its states can be reached, and each event that touches it either moves it or says why not.
const moves = [...entries.values()].filter((entry) => entry.kind === "move").map((entry) => entry.item);
for (const thing of area.things ?? []) {
  const own = moves.filter((move) => move.thing === thing.name);
  if ((thing.states ?? []).length > 0 && own.length === 0) problems.push(`${thing.name} has states and no moves`);
  for (const state of thing.states ?? []) {
    if (own.length === 0 || own.some((move) => move.to === state)) continue;
    const line = `${thing.name}: no move reaches "${state}"`;
    if (thing.owned === "partly") notes.push(`${line} (partly owned: another area may)`);
    else problems.push(`${line}; add the move, or mark the thing "owned": "partly"`);
  }
}
for (const event of area.events ?? []) {
  for (const name of [event.thing, ...(event.also ?? [])]) {
    if (!states.has(name) || states.get(name).size === 0) continue;
    const moved = (event.moves ?? []).some((move) => move.thing === name);
    if (!moved && !(event.unchanged ?? {})[name]) problems.push(`event ${event.id}: no move for ${name}; add one, or give the reason in "unchanged"`);
  }
}

const statements = [...entries.values()].filter((entry) => entry.kind !== "move").length;
if (statements > 110) notes.push(`${statements} statements: past about a hundred, split the area along its things`);
for (const line of notes) console.log(`note: ${line}`);
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${statements} statements, ${entries.size - statements} moves, ${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
