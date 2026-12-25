# collate

To collate is to compare versions of a text and record where they differ in substance. This is a
skill for a coding assistant that does it for a codebase. It keeps a plain-language description of what one area of a system
does, and when the code changes it shows what changed **in the domain**: the states, the rules, who may
do what. Git shows the code difference; this shows what the code difference means.

You read one screen of signals: what changed, and what needs your decision. Each signal opens to the
statements behind it, and each statement to its evidence in the code and the documents.

It is a set of instructions and one HTML template. There is nothing to install and nothing to run.

## Install

Copy the `collate` folder into your project's `.claude/skills/`, or into `~/.claude/skills/` to have
it everywhere:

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
when you zoom in. It is built from the files the skill already keeps and needs nothing written by hand.

[`example/`](example/) holds an invented library with its map and one change page, to open and tap through.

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
| `page-check.mjs` | Opens a page or the map in headless Chromium and taps everything on it (needs Playwright) |

## Which model

The second reader is where the accuracy comes from, and it has to be at least as capable as the writer.
In our trials a small model wrote a first pass about as complete as a middle one, but a small model
checking a small model reported an incomplete description as complete. Use your most capable model for
the check.

A change to one area costs roughly 600,000 to 900,000 tokens across the writer, the second reader and
the fixes, nearly all of it reading code.

## What to expect, and what not

Measured on a few dozen changes across seven repositories, scored by other model readers against lists
of changes:

- A writer alone states about half to two thirds of a large change and writes about one statement in
  five more broadly than the code applies it.
- After the second reader and one round of fixes, nearly everything on the lists was stated and a few
  statements in a hundred were still too broad. The lists were shorter than what careful readers found,
  so the real figures are worse.
- Almost everything is read from the code and not run. One finding was reproduced by running the code
  (a framework setting that made two operations refuse every call); one was confirmed when the next
  merge fixed it.
- A first description needs the check as much as an update does: expect the second reader to find a
  good share of its statements too broad and some moves missing.
- Whether the signals help a person decide faster has not been measured.

It directs your attention. It is not a gate: do not treat an empty signal list as proof that nothing
changed.

## Privacy

The skill sends nothing anywhere by itself. Your code and documents are read by whichever assistant you
run it with, under that assistant's terms. The HTML page is one file with no network access; it contains
your statements and file paths, so treat it as you treat the code.

## Licence

MIT. See [LICENSE](LICENSE).
