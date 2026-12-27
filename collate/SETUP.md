# Setting up a repository

Done once. It ends with `GLOSSARY.md` holding the words for the areas the person cares about,
`docs/domain/sources.md` saying where the documents are, and `docs/domain/index.json` naming every
thing in the product.

## 1. Find the documents

Look for: a glossary, a product or requirements document, decision records, `docs/`, READMEs, an API
description and its changelog, comments on database tables. Ask the person one question: "Is there
anywhere else this product is described, in or out of the repository?"

A **document** is text written to tell a person what the product does: the files above, descriptions in
an API schema, and wording the product shows its users (messages, emails, labels). Code comments and
tests are not documents. A repository with none of these is described from code alone, and
`sources.md` says so.

Write `docs/domain/sources.md`: one line per source with its path and what it is an authority on, and
one line for anything the person named that you cannot read. Sources are ranked: when two disagree, the
person says which wins, and you record that here. Until they have, use this order and write "default
order, not ranked by a person": decision records and contracts (an API description, a schema's
comments) first, then product and requirements documents, then tickets and plans, which say what was
intended at one moment and are often overtaken; two documents that disagree with each other are a question for the signals.

## 2. Draft the glossary

If `GLOSSARY.md` exists, read it and go to step 3 with only the terms it lacks.

Otherwise draft it from the documents and the code, without asking first:

- Collect the nouns the product is built from: what the documents name, the database's tables and
  status values, the names in the API and the interface.
- For each concept choose one word. Prefer the word the documents and the interface use over the word
  the code uses. List the others under `_Avoid_`.
- Define what it IS in one or two sentences. No table, function or file names: a glossary holds no
  implementation.
- Leave out general programming words.

Format:

```md
# <Product>

<One or two sentences: what this product is.>

## Language

**Invoice**:
A request for payment the Principal issued for an Order.
_Avoid_: Bill, receivable
```

Group terms under subheadings when clusters appear.

## 3. Walk the person through it

Present the draft a cluster at a time, five terms at most, and for each cluster bring the **doubts**,
not the certainties:

- **Two words, one thing**: "The documents say Client, the code says Customer, the interface says
  Account. I chose Customer. Right?"
- **One word, two things**: "Order means both the request and its current version. Are those one thing?"
- **A boundary**: test it with a scenario you invent. "A Payment arrives for more than the Invoice. Is
  the excess a Payment, or something else?"
- **Code against words**: "You call it cancelled; the code has cancelled and voided. Are both needed?"

Write each term into `GLOSSARY.md` the moment the person settles it. A term they cannot settle goes in
a section `## Open` with the question. Stop when every term the first area needs is settled or open:
the rest of the product can wait until an area needs it.

## 4. Index the whole domain

So that the person sees the whole product and not only the areas someone thought to name, write
`docs/domain/index.json`. It is thin: names only, no statements, no evidence.

```json
{ "commit": "<short id>",
  "things": [
    { "name": "Invoice", "area": "invoices-and-commission", "states": ["invoiced", "shipped", "voided"], "statesFrom": "schema",
      "events": ["recorded", "shipped", "voided"],
      "links": [ { "to": "Commission", "how": "<one line: what passes between them>" } ] }
  ],
  "outside": [ { "name": "<a system the product sends to or hears from>", "things": ["Invoice"] } ] }
```

- **Things** come from the glossary, the database's tables and the interface: every noun a person would
  name, each in one area. `area` is the file name the area has or will have; `null` if you cannot place it.
- **States** from a status column are easy and are the minority. Many are read from a date, an empty
  field, a row existing, or history. List what you can see and set `"statesFrom": "schema"`: unconfirmed.
  Describing the area later replaces them and sets `"described"`.
- **Events** are names only, and include what jobs, webhooks and scripts do, not only what screens do.
- **Links** say which things act on which, across areas, and `outside` names the systems the product
  sends to or hears from. Changes that reach across an area's edge are the ones a writer misses.

Have the **Second reader** check it for one thing only: things, links and outside systems that are
missing. Show the person the list of things by area, and ask which area to describe first.

Then describe the first area: [DESCRIBE.md](DESCRIBE.md). When an area is described or updated, bring
its entries in the index up to date, run `node <collate>/tools/chain.mjs`, and rebuild the map ([MAP.md](MAP.md)).
Build the map once now too: with only the index it already shows every region, all of them undescribed.
