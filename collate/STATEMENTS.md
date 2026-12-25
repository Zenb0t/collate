# The statements file

`docs/domain/<area>.json`. One file per area. An area is a part of the product a person would name:
"invoices and commission", "share links", "bookings".

```json
{
  "area": "Invoices and commission",
  "commit": "<short id the file is true of>",
  "paths": ["<folders holding the area's own code>"],
  "things": [
    { "name": "Invoice", "meaning": "<one sentence>", "states": ["invoiced", "shipped", "voided"], "owned": "fully" }
  ],
  "events": [
    { "id": "invoice-voided", "verb": "voided", "when": "An Invoice recorded by mistake is voided", "who": "the Representative",
      "thing": "Invoice", "also": ["Payment"], "unchanged": { "Payment": "<why this event leaves it as it was>" },
      "requires": [ <statement> ], "produces": [ <statement> ],
      "moves": [ { "id": "M17", "thing": "Invoice", "from": "invoiced", "to": "voided", "status": "observed", "document": null, "code": { }, "note": "<optional>" } ] }
  ],
  "invariants": [ <statement> ],
  "crossCutting": [ <statement> ],
  "questions": [ "<what the person has to decide or nobody could tell>" ]
}
```

A statement:

```json
{ "id": "S97", "text": "<one sentence, glossary words, no code names>",
  "status": "stated+observed",
  "document": { "file": "docs/prd.md", "where": "CM-8", "quote": "<a sentence copied exactly>" },
  "code": { "file": "apps/server/.../posting.ts", "lines": "449-468", "says": "<what that code does>" },
  "follows": ["S12"], "note": "<optional>", "suspect": false }
```

## How a statement is known

| `status` | Meaning | Shown to the person as |
|---|---|---|
| `stated+observed` | a document says it and the code does it | agreed |
| `observed` | the code does it; no document says it | code only |
| `stated` | a document says it; no code found | document only |
| `contradicted` | a document says one thing, the code another; both in `note` | disagree |
| `inferred` | follows from the statements in `follows`, or from a default of the framework named in `note` | inferred |
| `unknown` | could not tell; `note` says what would settle it | unknown |

| `unreached` | the code is there, but nothing runs, calls or schedules it; `note` says what was searched | not in use |

`"suspect": true` marks a statement of behaviour that looks unintended. It keeps its status (usually
`observed`), and its `note` gives the domain steps that produce it and the guards looked for. A move takes
the same `status` values as a statement.

## Rules

- Ids `S1…` and `M1…` are unique in the file and never reused, so a statement keeps its id for life. A
  statement that moves to another event keeps its id. A statement whose meaning is replaced is removed
  and a new one added: an old id never carries a new meaning.
- `code` cites the function or rule that **decides** the behaviour, not a caller, a type or a test.
  Usually one place. Where a rule is split, as between client and server, `code` is a list of places,
  each `{ file, lines, says }`. Where the behaviour is a missing guard, cite the write or query that
  lacks it. Where the behaviour is that nothing is there at all, cite the search:
  `{ "looked": ["<folder or file>", …], "says": "not found" }`.
- `document.quote` is copied exactly. Where two documents disagree with each other, `document` is a
  list and the statement is `contradicted`. A source with no commit (a web page, a wiki, a ticket) adds
  `"read": "<date>"`; one the repository's other readers cannot open adds `"private": true`. A quote
  from either cannot be checked by script, and `tools/lint.mjs` says so instead of failing.
- A `contradicted` statement may say which side looks right: `"leans": "code" | "document"`, with the
  reason in `note`. Leave it out when you cannot tell. The person decides either way.
- `moves` is complete for each thing in `things`: every change of state a path through the code can
  make, one entry per from→to pair under each event that makes it, `from: "new"` on creation, `to:
  "deleted"` when the record is removed. A move no path can reach is left out, and a statement says why.
- States are spelled as the code spells them, also where the glossary has a friendlier word: the
  glossary entry gives the code's spelling. Where the code keeps no status but flags or dates, name the
  states in plain words and say in the thing's `meaning` what each is read from. Two independent
  dimensions (active or not, public or private) are two things.
- A thing the area only touches gets the moves the area's events make, no more, and `"owned": "partly"`:
  other areas move it too, so a state this file never reaches is expected.
- An event names every thing it acts on: one in `thing`, the others in `also`. For each of them it has a
  move, or an entry in `unchanged` giving the reason. Missing moves hide here: an event that lists some
  of its moves and not all.
- A statement says a rule only as widely as the code applies it. Where several paths do the same job
  (two routes, an old and a new API, a batch and a single form), check each before writing "always" or
  "every", and name the path that differs.
- `verb` is the one word the page writes on this event's arrows ("voided", "reversed"); two only when one cannot say it.
- `questions` stays true: remove one a change answers, add one a change raises.
- `<area>.md` is rewritten from the file whenever it changes, in this order: the area in five lines; one
  `stateDiagram-v2` per thing with states, arrows labelled with the event's verb; "Documents and code
  disagree" and "Looks unintended" (`contradicted` and `suspect` statements, each one line); the
  `questions`; then each event as a heading with its statements inside `<details>`, and the invariants
  and cross-cutting statements the same way. Each statement is shown as its label from the table above,
  its id and its text.
