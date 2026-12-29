#!/usr/bin/env node
// Reads the two page templates for what a browser never complains about: a value written by hand where a token exists, a
// token or class nobody uses, a name that is not there, and leftovers in the script. For working on collate itself.
// Usage: node dev/lint-templates.mjs [template.html ...]
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

const TEMPLATES = ["map-template.html", "page-template.html"].map((name) => fileURLToPath(new URL(`../collate/${name}`, import.meta.url)));
/** Where the design has tokens for type, corners and colour, a number of its own is a slip. The change page has tokens for colour only. */
const TOKENS = { "map-template.html": ["font-size", "border-radius", "z-index"], "page-template.html": [] };

const between = (text, open, close) => text.split(open).slice(1).map((part) => part.split(close)[0]).join("\n");
const without = (text, pattern) => text.replace(pattern, (found) => found.replace(/[^\n]/g, " "));
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
const unique = (list) => [...new Set(list)];

/** The rules of a style sheet that are not custom properties: what the tokens are for. */
const usesOf = (css) => without(css, /--[\w-]+\s*:[^;}]+/g);

const RULES = {
  /** Colours live in the tokens, so that dark and light stay one design. */
  colours: ({ css, script }) => [
    ...all(usesOf(css), /(#[0-9a-f]{3,8}\b(?=[^{}]*[;}])|\brgba?\([^)]*\))/gi).map((colour) => `the colour ${colour} is not a token`),
    ...all(script, /(#[0-9a-f]{6})\b/gi).map((colour) => `the script holds the colour ${colour}`),
  ],
  /** Sizes with a scale come from it. One that depends on the zoom, or is relative, is worked out where it is used. */
  scale: ({ css, name }) => (TOKENS[name] ?? []).flatMap((property) =>
    all(usesOf(css), new RegExp(`[;{\\s]${property}:([^;}]+)`, "g")).filter((value) => /^\d+(\.\d+)?(px|rem)?$/.test(value.trim())).map((value) => `${property}:${value} is not on the scale`)),
  /** A property that is read is set somewhere, and one that is set is read. */
  properties: ({ css, script, markup }) => {
    const set = new Set([...all(css, /(--[\w-]+)\s*:/g), ...all(script + markup, /(--[\w-]+)['"]?\s*[:,]/g)]);
    const read = new Set(all(css + script + markup, /var\((--[\w-]+)/g));
    const families = all(script, /var\((--[\w-]+)\$\{/g), inFamily = (property) => families.some((family) => property.startsWith(family));
    return [
      ...[...read].filter((property) => !set.has(property) && !families.includes(property)).map((property) => `${property} is read and never set`),
      ...[...set].filter((property) => !read.has(property) && !inFamily(property)).map((property) => `${property} is set and never read`),
    ];
  },
  /** A class that is styled is given to something. */
  classes: ({ css, script, markup }) => unique(all(css.replace(/\{[^{}]*\}/g, "{}"), /\.([a-z][\w-]*)/gi))
    .filter((name) => !new RegExp(`(^|[^\\w-])${name}([^\\w-]|$)`, "m").test(script + markup)).map((name) => `.${name} is styled and never used`),
  /** `!important` ends an argument that specificity should not have started. These are the ones it is for. */
  important: ({ css }) => all(css, /([^{}]+)\{[^{}]*!important[^{}]*\}/g).map((selector) => selector.trim())
    .filter((selector) => !/hidden|^\*,|\.still|\.moving|data-motion|\.tight/.test(selector)).map((selector) => `${selector} needs !important`),
  /** What is declared is used, and a comment describes what is under it. */
  leftovers: ({ script }) => [
    ...unique(all(script, /\b(?:const|let|function)\s+([\w$]+)/g)).filter((name) => script.split(new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$&")}(?![\\w$])`)).length === 2).map((name) => `${name} is declared and never used`),
    ...all(script, /(\/\*\*[^\n]*\*\/)\n\s*\/\*\*/g).map((comment) => `this comment describes nothing: ${comment.slice(0, 70)}`),
  ],
};

function lint(path) {
  const text = readFileSync(path, "utf8"), css = without(between(text, "<style>", "</style>"), /\/\*[\s\S]*?\*\//g), script = between(text, "<script>", "</script>");
  const template = { name: basename(path), css, script, markup: text.split("</style>")[1].split("<script>")[0] };
  return Object.entries(RULES).flatMap(([rule, check]) => unique(check(template)).map((line) => `${template.name}: ${rule}: ${line}`));
}

const paths = process.argv.length > 2 ? process.argv.slice(2) : TEMPLATES;
const problems = paths.flatMap(lint);
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
