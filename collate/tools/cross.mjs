#!/usr/bin/env node
// Lists the places where two areas' descriptions should be read side by side, because a finding no single
// area shows can only be there: a thing two areas describe, a link the index says crosses between areas, an
// outside system two areas reach, a thing several areas meet at that none describes.
// It decides nothing: each entry is a question for a reader, with the statements from both sides.
// Usage: node cross.mjs [--root <repository folder, default .>] [--json]
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { args, flatten, readJson, wording } from "./lib.mjs";

const { named } = args(process.argv.slice(2));
const root = typeof named.root === "string" ? named.root : ".";
const dir = join(root, "docs", "domain");
if (!existsSync(dir)) { console.error(`no ${dir}`); process.exit(2); }
const SKIP = new Set(["index.json", "map.json"]);
const areas = readdirSync(dir).filter((name) => name.endsWith(".json") && !SKIP.has(name)).sort()
  .map((name) => ({ key: name.replace(/\.json$/, ""), file: readJson(join(dir, name)) }));
const index = existsSync(join(dir, "index.json")) ? readJson(join(dir, "index.json")) : { things: [], outside: [] };

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text, name) => new RegExp(`(^|[^A-Za-z])${escaped(name)}s?([^A-Za-z]|$)`, "i").test(text ?? "");
/** The statements and moves of an area that are about a named thing or system, as "<area>:<id>". */
function about(area, name) {
  return [...flatten(area.file)].filter(([, entry]) => (entry.kind === "move" ? entry.item.thing === name : mentions(entry.item.text, name)))
    .map(([id, entry]) => ({ id: `${area.key}:${id}`, text: wording(entry), status: entry.item.status }));
}
const describes = (area, name) => (area.file.things ?? []).find((thing) => thing.name === name);
const ownerOf = (name) => areas.find((area) => describes(area, name) && describes(area, name).owned !== "partly")
  ?? areas.find((area) => area.key === (index.things ?? []).find((thing) => thing.name === name)?.area && describes(area, name));
const statesOf = (area, name) => new Set(describes(area, name)?.states ?? []);
const pairsOf = (area, name) => new Set([...flatten(area.file).values()].filter((e) => e.kind === "move" && e.item.thing === name).map((e) => `${e.item.from}>${e.item.to}`));

const entries = [], problems = [];

// 1. A thing two areas describe: do they agree on its states, and does one move it where the other says it cannot go?
const names = new Set(areas.flatMap((area) => (area.file.things ?? []).map((thing) => thing.name)));
for (const name of names) {
  const holders = areas.filter((area) => describes(area, name));
  if (holders.length < 2) continue;
  const full = holders.filter((area) => describes(area, name).owned !== "partly");
  if (full.length > 1) problems.push(`${name} is fully owned by ${full.map((a) => a.key).join(" and ")}: mark all but one "owned": "partly"`);
  for (let i = 0; i < holders.length; i++) for (let j = i + 1; j < holders.length; j++) {
    const [one, other] = [holders[i], holders[j]];
    // A partly owned thing is expected to lack what its owner has; only what it has beyond the owner is a question.
    const partly = (area) => describes(area, name).owned === "partly";
    const beyond = (a, b, of) => (partly(b) && !partly(a) ? [] : [...of(a, name)].filter((x) => !of(b, name).has(x)));
    const onlyOne = beyond(one, other, statesOf), onlyOther = beyond(other, one, statesOf);
    const movesOne = beyond(one, other, pairsOf), movesOther = beyond(other, one, pairsOf);
    entries.push({
      kind: "shared thing", what: `${name} is described by ${one.key} and ${other.key}`,
      ask: [
        onlyOne.length || onlyOther.length ? `States differ: only ${one.key} has ${onlyOne.join(", ") || "none"}; only ${other.key} has ${onlyOther.join(", ") || "none"}. Same thing spelled twice, or a state one area does not know?` : null,
        movesOne.length ? `${one.key} moves it ${movesOne.join(", ")}, which ${other.key} does not list. Does any statement of ${other.key} assume this cannot happen?` : null,
        movesOther.length ? `${other.key} moves it ${movesOther.join(", ")}, which ${one.key} does not list. Does any statement of ${one.key} assume this cannot happen?` : null,
        `Read what both say about ${name} together: does either rely on something the other can undo or does differently?`,
      ].filter(Boolean),
      sides: { [one.key]: about(one, name), [other.key]: about(other, name) },
    });
  }
}

// 2. A link the index says crosses from one area to another: what does each side say about the other's thing?
for (const thing of index.things ?? []) for (const link of thing.links ?? []) {
  const from = ownerOf(thing.name), to = ownerOf(link.to);
  if (!from || !to || from === to) continue;
  const there = about(from, link.to), back = about(to, thing.name);
  entries.push({
    kind: "link", what: `${thing.name} (${from.key}) → ${link.to} (${to.key})${link.how ? `: ${link.how}` : ""}`,
    ask: [
      there.length === 0 ? `${from.key} says nothing about ${link.to}. What does it do to it, or expect of it?` : null,
      back.length === 0 ? `${to.key} says nothing about ${thing.name}. What does it assume about where its ${link.to} comes from?` : null,
      there.length > 0 && back.length > 0 ? `Read the two sides together: same outcome, same order, same refusals? Does one side rely on something the other can undo?` : null,
    ].filter(Boolean),
    sides: { [from.key]: there, [to.key]: back },
  });
}

// 3. An outside system that two described areas reach: do they send it things that fit together?
for (const system of index.outside ?? []) {
  const reaching = areas.map((area) => ({ area, said: about(area, system.name) })).filter(({ said }) => said.length > 0);
  if (reaching.length < 2) continue;
  entries.push({
    kind: "outside system", what: `${system.name} is reached by ${reaching.map(({ area }) => area.key).join(", ")}`,
    ask: [`Do these areas send ${system.name} things that fit together, or can one overwrite or contradict what another sent?`],
    sides: Object.fromEntries(reaching.map(({ area, said }) => [area.key, said])),
  });
}

// 4. A thing with states that no area describes, which two or more described areas link to or speak of:
//    a meeting point nobody has read.
for (const thing of index.things ?? []) {
  if (ownerOf(thing.name) || (thing.states ?? []).length === 0) continue;
  const linking = new Set();
  for (const other of index.things ?? []) {
    const owner = ownerOf(other.name);
    if (owner && ((other.links ?? []).some((link) => link.to === thing.name) || (thing.links ?? []).some((link) => link.to === other.name))) linking.add(owner.key);
  }
  for (const area of areas) if (about(area, thing.name).length > 0) linking.add(area.key);
  if (linking.size < 2) continue;
  entries.push({
    kind: "undescribed meeting point", what: `${thing.name} is described by no area, and ${[...linking].join(", ")} meet at it`,
    ask: [`Describe ${thing.name} next: what each of these areas does to it is stated, what it does in between is not.`],
    sides: Object.fromEntries(areas.filter((area) => linking.has(area.key)).map((area) => [area.key, about(area, thing.name)])),
  });
}

if (named.json) console.log(JSON.stringify({ entries, problems }, null, 2));
else {
  entries.forEach((entry, i) => {
    console.log(`\n${i + 1}. [${entry.kind}] ${entry.what}`);
    for (const question of entry.ask) console.log(`   ? ${question}`);
    for (const [key, said] of Object.entries(entry.sides)) {
      console.log(`   ${key}: ${said.length} statements${said.length > 12 ? ", first 12" : ""}`);
      for (const line of said.slice(0, 12)) console.log(`     ${line.id}  ${line.text}`);
    }
  });
  for (const line of problems) console.log(`problem: ${line}`);
  console.log(`\n${entries.length} places to read side by side, ${problems.length} problems`);
}
process.exit(problems.length > 0 ? 1 : 0);
