# Example: an invented library

Everything here is made up to show what collate writes. There is no code behind it, so the file paths
it cites do not exist and `lint.mjs` would say so.

Open these in a browser:

- [`docs/domain/map.html`](docs/domain/map.html): the map of the whole domain. Two regions are
  described (Loans, Holds); the rest are only named. Three findings sit across areas.
- [`docs/domain/changes/c2d4e6f-loans.html`](docs/domain/changes/c2d4e6f-loans.html): one change to
  Loans, as signals to tap through.

The files they are built from:

| File | What it is |
|---|---|
| `GLOSSARY.md` | The words |
| `docs/domain/index.json` | Every thing in the product, its area and its links |
| `docs/domain/loans.json`, `holds.json` | The two described areas |
| `docs/domain/before/loans.json` | Loans as it stood before the change (in a real repository this comes from git) |
| `docs/domain/changes/c2d4e6f-loans.json` | The change: signals and the second reader's check |
| `docs/domain/map.json` | What a person or the model decided for the map: the headline and the findings |

To rebuild them from this folder:

```
node ../collate/tools/map.mjs
node ../collate/tools/build.mjs docs/domain/changes/c2d4e6f-loans.json --before docs/domain/before/loans.json --after docs/domain/loans.json
node ../collate/tools/cross.mjs
```
