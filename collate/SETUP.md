# Setting up a repository

Done once. It ends with `GLOSSARY.md` holding the words for the areas the person cares about, and
`docs/domain/sources.md` saying where the documents are.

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

Then describe the first area: [DESCRIBE.md](DESCRIBE.md).
