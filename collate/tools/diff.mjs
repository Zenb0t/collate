#!/usr/bin/env node
// Lists what differs between two area files: added, reworded and removed ids, and new events, things and questions.
// Usage: node diff.mjs <before.json> <after.json> [--corrections S30,S31] [--json]
import { args, compare, flatten, readJson, wording } from "./lib.mjs";

const { positional, named } = args(process.argv.slice(2));
if (positional.length !== 2) { console.error("usage: node diff.mjs <before.json> <after.json> [--corrections ids] [--json]"); process.exit(2); }
const before = readJson(positional[0]), after = readJson(positional[1]);
const corrections = typeof named.corrections === "string" ? named.corrections.split(",") : [];
const diff = compare(before, after, corrections);
if (named.json) { console.log(JSON.stringify(diff, null, 2)); process.exit(0); }

const was = flatten(before), now = flatten(after);
const show = (title, ids, from) => {
  console.log(`\n${title} (${ids.length})`);
  for (const id of ids) console.log(`  ${id}  ${wording(from.get(id) ?? was.get(id))}`);
};
show("Added", diff.added, now);
show("Reworded: text or status", diff.reworded, now);
show("Removed", diff.removed, was);
show("Corrections", diff.corrections, now);
console.log(`\nNote or citation only (${diff.touched.length}): ${diff.touched.join(" ")}`);
console.log(`Untouched: ${diff.untouched.length}`);
for (const key of ["events", "things", "questions"]) console.log(`${key}: +${diff[key].added.length} -${diff[key].removed.length}`);
