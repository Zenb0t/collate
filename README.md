# collate

To collate is to compare versions of a text and record where they differ in substance. This is a
skill for a coding assistant that does it for a codebase. It keeps a plain-language description of what one area of a system
does, and when the code changes it shows what changed **in the domain**: the states, the rules, who may
do what. Git shows the code difference; this shows what the code difference means.

You read one screen of signals: what changed, and what needs your decision. Each signal opens to the
statements behind it, and each statement to its evidence in the code and the documents.

It is a set of instructions, two HTML templates and a few plain Node scripts with no dependencies.

## Install

In the repository you want described:

```sh
npx skills add Zenb0t/collate
```

It asks which assistant to install for. Add `-g` to have collate in every project. The
[`skills`](https://github.com/vercel-labs/skills) installer needs Node 22.20 or later and is a separate
tool that sends anonymous usage data; set `DISABLE_TELEMETRY=1` to turn that off.

To install by hand instead, copy the `collate` folder to where your assistant looks for skills. For Claude
Code that is `.claude/skills/` in your project, or `~/.claude/skills/` for every project; for Codex and
Cursor it is `.agents/skills/` in your project:

```sh
git clone https://github.com/Zenb0t/collate
cp -r collate/collate <your-repo>/.claude/skills/
```

## Use

In the repository you want described, ask the assistant:

| You say | It does |
|---|---|
| "Set up collate here" | Finds where the documents live, drafts `GLOSSARY.md`, asks you about the words it is unsure of |
| "Describe the billing area" | Writes `docs/domain/billing.json` and a readable `billing.md` with a state diagram |
| "What did merge #412 do to billing?" | Updates the description, has a second reader check it, writes the signals |
| "Make the page for that" | Builds a self-contained HTML page you can tap through |
| "Where do the documents and the code disagree on billing?" | Lists the disagreements as decisions for you |

An area is something you would name in conversation: a module, or one thing's life (an order, an
invoice). Keep it to about a hundred statements; split larger ones.

### Catching up on a period

To see what happened to an area while you were away:

1. Describe the area as of the commit you last knew.
2. List the merges since then that touch it, oldest first.
3. Ask for each in turn. One merge at a time finds more than one large step: small unrelated changes
   get lost in a large difference.

If there are too many merges, group them by week, and expect to miss more. A large open pull request
can be taken as one change; the description is then true of that branch, not of what is live.

## What it writes

```
GLOSSARY.md                      the product's words
docs/domain/
  sources.md                     where the documents live
  <area>.json                    the statements
  <area>.md                      the area as it stands
  changes/<to>-<area>.json|md    one change: the signals and the second reader's verdicts
  changes/<to>-<area>.html       the page, if asked for
```

Commit these with the code. A pull request then shows the domain difference beside the code difference.

## The map

`docs/domain/map.html` shows the whole product on one zoomable page: a block per region, solid where it
has been described and dashed where it is only named, arrows where regions meet, and each thing's states
when you zoom in. Search it before a change: a file path, a thing, a state or a word opens the rules it
carries and what else touches it, and every view has a link you can share. Inside a region, drag a state or a
graph to where it reads best and collapse the ones you do not need. Its colour, corners and text size are yours to set. It is built from the files the
skill already keeps and needs nothing written by hand.

[`example/`](example/) holds an invented library with its map and one change page, to open and tap through.
The same example is on the project page: <https://zenb0t.github.io/collate/>.

## Tools

`collate/tools/` holds seven scripts the skill uses, plain Node with nothing to install:

| Script | Does |
|---|---|
| `lint.mjs` | Checks an area file's format, that cited line ranges exist, that quotations are in their files, that every state is reached and that each event moves the things it acts on or says why not |
| `diff.mjs` | Lists added, reworded and removed ids between two area files |
| `build.mjs` | Writes the counts and the two pages; fails unless every changed id is in exactly one signal |
| `chain.mjs` | Checks that each change starts where the last ended and that every thing is in the index with an owner; lists changed files no described area covers |
| `map.mjs` | Draws `docs/domain/map.html`, a zoomable map of the whole domain, from the index, the area files and the glossary |
| `cross.mjs` | Lists where two areas' descriptions must be read side by side: shared things, links between areas, outside systems, undescribed meeting points |
| `page-check.mjs` | Opens a page or the map in headless Chromium at phone and desktop size, and the map on a wide screen too, and tries everything on it (needs Playwright) |

To change the pages themselves, edit the two templates in `collate/` and run `node dev/lint-templates.mjs`: it
finds values written by hand where the design has a token, and styles, names and comments left behind.
`node dev/test-maps.mjs <folder>` builds two maps of made-up content for `page-check.mjs`, for what the example is
too small to show. Every pull request runs both, and checks that the example's pages match what the tools build.

## Which model

The second reader is where the accuracy comes from, and it has to be at least as capable as the writer.
In our trials a small model wrote a first pass about as complete as a middle one, but a small model
checking a small model reported an incomplete description as complete. Use your most capable model for
the check.

A large change to one area costs roughly 500,000 tokens across the writer and the second reader, nearly
all of it reading code.

## What to expect, and what not

Measured two ways. First on a few dozen changes across seven repositories; then, more strictly, on four
large changes in four open-source projects, each scored by a separate model against a fixed list of real
changes, where a statement counts as wrong if it fails on any path:

- A writer alone states about four in five of the listed changes, and about three in ten of the
  statements it writes are wrong somewhere, nearly always by being broader than the code.
- After the second reader, about nineteen in twenty of the listed changes were stated and about one
  statement in twelve was still wrong somewhere. The lists are shorter than what careful readers find,
  so real coverage is lower.
- Running the same arrangement twice moves these figures by a few points. A third model re-reading the
  second reader's fixes did not improve them.
- Almost everything is read from the code and not run. One finding was reproduced by running the code
  (a framework setting that made two operations refuse every call); one was confirmed when the next
  merge fixed it.
- A first description needs the check as much as an update does: expect the second reader to find a
  good share of its statements too broad and some moves missing.
- Whether the signals help a person decide faster has not been measured.

It directs your attention. It is not a gate: do not treat an empty signal list as proof that nothing
changed.

## Privacy

collate collects no telemetry and sends nothing anywhere by itself. Your code and documents are read by whichever assistant you
run it with, under that assistant's terms. The HTML page is one file with no network access; it contains
your statements and file paths, so treat it as you treat the code.

## Licence

MIT. See [LICENSE](LICENSE).
