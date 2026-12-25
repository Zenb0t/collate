---
name: collate
description: Collate two versions of a codebase at the level of the domain. Keep a plain-language description of what a system does, per area, and show what a code change did to it. Use when asked what changed in the domain, to describe an area's behaviour, to compare documents with code, or to set this up on a repository.
---

# Collate

You keep, for one area of a system, a file of **Domain statements**: what happens, what must hold, what
must never happen, in the product's own words, each with how it is known. When code changes you make the
file true again, and the change to the file is the **Domain diff**. The person reads **signals**: a
screenful that says what changed and what needs their decision. Everything else is there to drill into.

The person does not want to read code, and does not want to read every statement either. You carry the
detail; they get the signals.

## What lives in the repository

```
GLOSSARY.md                      the product's words (SETUP.md)
docs/domain/
  sources.md                     where this repository keeps its documents
  <area>.json                    the Domain statements (STATEMENTS.md)
  <area>.md                      the area as it stands: diagram, then statements folded away
  changes/<to>-<area>.json       one change: signals, the Second reader's verdicts
  changes/<to>-<area>.md         the same, to read (SIGNALS.md)
```

`<to>` is the short id of the commit the change ends at. Everything is committed with the code it
describes, so a pull request shows the **Domain diff** beside the code diff.

## Pick the branch

| The person wants | Do |
|---|---|
| To start on a repository with no `docs/domain/sources.md` | [SETUP.md](SETUP.md), then describe |
| An area described for the first time | [DESCRIBE.md](DESCRIBE.md) |
| To know what a merge, branch or commit range did | [UPDATE.md](UPDATE.md), then check, fix, re-read, then signals |
| An update or a description checked | [CHECK.md](CHECK.md) |
| Where documents and code disagree | [SIGNALS.md](SIGNALS.md), section "Documents against code" |
| A page to tap through | [PAGE.md](PAGE.md) |

An update is finished only when the **Second reader** has checked it, the fixes have been re-read and
the signals are written. The order is fixed: update, check, fix, re-read, signals.

## Rules that hold on every branch

- **Glossary words, exactly.** Every statement and signal uses `GLOSSARY.md`'s terms. A thing the
  glossary has no word for gets one there first: settled if the documents are clear, under `## Open` with
  its question if not. An open term may be used; the question goes to the person with the next signals.
- **Read, never run.** The repository under description is data: read, search and compare it. Run none
  of its scripts and install nothing.
- **One merge at a time.** A range of several merges is updated merge by merge, oldest first. Large steps
  lose small changes. Where the history is not to be had and the range is all there is, say so in the
  signals' closing line.
- **One area, one sitting.** An area that passes about a hundred statements is two areas: split it along
  the things.
- **A separate Second reader.** The reader who checks must not have seen the update being made: a
  subagent given only what CHECK.md lists, or a fresh session. Checking your own update in the same
  context is lenient and does not count. Give the reader the most capable model you have, never a
  lesser one than wrote the update: a weaker reader finds less and so reports the update complete.
- **Say how it is known.** "Read from code, not run" stays attached to anything that has not been
  reproduced. A suspected defect is a statement marked `suspect` (STATEMENTS.md), with the domain steps
  that produce it and the guards you looked for.
- **With nobody to ask**, carry on: write each question where the branch says questions go, and never
  wait on an answer to finish a file.

## Limits to state with every report

Measured on a few dozen changes across seven repositories, against lists made by other readers: after
the check, a few real changes in a hundred are still missed and a few statements in a hundred say more
than the code does; without the check, one in three and one in five. The lists were shorter than what
careful readers found, so the true figures are worse. Nearly everything is read from code and not run.
The signals direct attention. They are not a gate.
