# The map of the whole domain

`docs/domain/map.html` is one self-contained page, no network, no install. Zoomed out it shows a block
per region with arrows where regions meet: solid is described, striped partly, dashed only named, so
what nobody has read yet is in plain view. Each block says what is unsettled in it, how much changed
lately and how many commits touched its files since it was read. Zoomed in it shows each thing's states,
its events and its words, with the latest change's moves in green.

It is made to be asked about a change before it is made:

- **Search** takes a file path, a thing, a state, a rule or its id, or a word, and says which regions it
  could not search because nobody has read them.
- **A file** opens every rule and move read from it, in line order, and the things they touch.
- **A thing, a state, an event or an outside system** opens what moves it, what it is linked to and the
  rules that name it, by region. This is found by name, so a rule that uses another word is missed.
- **Every view has its own address**, so it can be pasted into a pull request, and the browser's Back
  works. `/` goes to the search, Escape goes back, the arrow keys move the map and + and - zoom it.

With more than twelve links, the map draws only those of the region pointed at or open; the panel lists all.

## The groups view

Past a dozen regions the blocks stop answering "what goes where": a block is as tall as the diagrams in
it, and a well-linked region's links bundle into the gaps. So with `groups` in `map.json`, and a pane
with room, the whole map is drawn as groups instead:

- **Whole map**: each group is a box of tiles, one tile per region, on a ring. A line between two groups
  is thicker the more links run between them. Pointing at a group counts its links with each other group.
- **One region and what it meets** (`#around/<region>`): a tap on a tile puts that region in the middle
  with every region it is linked to around it, in the groups' order, each with an arrow for which way
  the link runs. A tap on another tile puts that one in the middle.
- **Into a region**: a tap on the tile in the middle, or a zoom in on any tile, opens the region: its
  things, states, events and rules. A plain card grows from the tile to the region's place at an even
  pace, and the region's contents fade in on it. It is drawn alone: the other regions are not blocks
  beside it. What it meets waits down the two sides of the pane, each on the side it has round the hub,
  and a tap on one opens that region in its place. Where the region needs the room they shrink to a dot and
  an arrow, and open out when pointed at.
- **Back out**: inside a region the zoom stops at the size the region opened at. Zooming out from
  there shrinks the card back to the middle tile among what it meets, and zooming out of that goes back
  to all the groups. One gesture, of a wheel or of two fingers, takes one step, however long it coasts. "Whole map" and 0 go all the
  way in one.
- **The blocks** side by side are what a pane without room for the groups, a phone among them, still
  shows. A link between two regions, or a finding, is shown on its own regions' blocks and no others.

## Arranging what is inside a region

A graph is laid out by the build, and a reader can put it right by hand. None of this changes what the files
say, and moving something never opens it.

- **A state** is dragged, and its arrows follow. It lines up with the states near it; Ctrl or Cmd held down
  lets it sit anywhere. By keyboard: the arrow keys, with Shift for a longer step. On a touch screen, rest a
  finger on it first: a swipe still moves the map.
- **A card** is moved among the others by the dots in its head, or by the arrow keys on them. A bar shows
  where it will land.
- **Collapse** a card with the arrow by its name, from the list in the panel, or all of a region's at once. A
  collapsed card still says how many states, moves and findings it holds, is outlined when something in it is lit, and
  opens when a view asks for it by name.
- Each thing's and state's own view has buttons that do the same moves without dragging. Escape puts back what
  is being dragged; Ctrl or Cmd with Z undoes, with Shift too it does it again.

The arrangement is kept in that reader's browser, for that file, and nobody else sees it.
**Reset layout** goes back to what the build worked out. A rebuilt map still opens cleanly: a saved layout
that misses a state is ignored, and a new card goes after the ones that were put in order.

## Style

The button beside the search opens the style settings, and closes them again: light or dark, the colour of described areas (six to
pick from, or any other), corners, the size of the panel, and motion. Each shows on the map at once and is kept
in that reader's browser, for every map opened from the same place. A colour is made lighter or darker where names would be
hard to read on it. **Reset style** goes back to the design's own.

Build it from the repository's root, and rebuild it whenever an area is described or updated:

```
node <collate>/tools/map.mjs
node <collate>/tools/page-check.mjs docs/domain/map.html
```

`map.mjs` reads `docs/domain/index.json`, every area file and `GLOSSARY.md`, and works out everything
itself: a region per area, links from the index's links, where each state sits, and which arrows to
draw. Changes come from `changes/*.json`. Where the repository has git history it also counts, locally,
the commits that touched an area's `paths` since its `commit`; without git that line is left out. It
needs nothing written by hand. `page-check.mjs` opens every address the map has, at phone and desktop
width and on two wide screens, walks the groups view where there is one, drags, reorders, collapses and undoes,
and fails on a script error, a network request, an address that leads nowhere, a cited file the search
misses, a link drawn across a region, groups that overlap, a control without a name, a covered label or
diagram text too small to read.

## What you decide: `docs/domain/map.json`

Optional. It holds only what a person or the model decides; leave out any key to keep the automatic
one. Write it after the first build, to say what the build cannot know.

```json
{ "headline": "<the one sentence a person should take from the map>",
  "findings": [ { "text": "<worth a look: one line>", "why": "<one or two sentences>", "ids": ["orders:S1", "invoices:S2"] } ],
  "links":    [ { "from": "<region id>", "to": "<region id>", "text": "<two or three words>", "why": "<one sentence>", "ids": ["orders:S1"] } ],
  "wide":     ["<event id>"],
  "draw":     { "<Thing>": ["new>draft", "draft>sent"] },
  "places":   { "<Thing>": [560, 130, { "new": [24, 60], "draft": [150, 60] }] },
  "source":   "https://github.com/<owner>/<repo>/blob/main/{file}#L{line}",
  "regions":  [ { "id": "sales", "name": "Orders", "area": "orders", "partial": "<what is described and what is not>" } ],
  "grid":     { "areas": "\"sales money\" \"people money\"", "columns": "960px 1200px" },
  "gridWide": { "areas": "\"sales money people\"", "columns": "960px 1200px 960px" },
  "groups":   [ { "name": "Selling", "regions": ["sales", "people"] }, { "name": "Money", "regions": ["money"] } ] }
```

- **`headline` and `findings`** are the reason to write this file: see "Findings across areas" below.
  Ids are `<area file name>:<statement id>`, and the build fails if one does not exist. A finding may
  carry `"code": "<file:lines>"`.
- **`links`** replace the automatic ones when you can say what passes and which statements cross.
  A region's id is its area's file name with only letters and digits; the build prints nothing else, so
  read them from the area file names (`unplaced` and `outside` are the two it adds).
- **`wide`** names catch-all events (a data load, an administrator's override, a script): their verb is
  left off arrow labels, where it would bury the ordinary one, and still shows on a tap.
- **`draw`** is the path worth drawing for a dense thing. Every other move becomes a button under the
  picture, grouped by event, so nothing is hidden. Without it, a thing with more than twelve arrows gets
  the path a walk from creation reaches first, and an arrow whose label would land on a state is listed
  below instead of drawn.
- **`places`** puts states by hand, `[width, height, { state: [x, y] }]`, when the automatic rows read
  badly. A thing placed by hand must place every state, `new` and `deleted` included.
- **`source`** turns each citation into a link to the code. Without it, a path can be copied.
- **`regions` and `grid`** rearrange the blocks. `partial` marks a region whose area is described only
  in part.
- **`gridWide`** is a second arrangement, used when the map's pane is 700px wide or more. A narrow pane
  shows `grid` at its own width and runs downwards, so a `grid` narrow enough for a phone is a tall strip,
  and a wide screen fits that whole strip in and shows it tiny. Give both once there are more than about
  a dozen regions: `grid` of two or three columns, `gridWide` about one and a half times as wide as it
  is tall. Put regions of like height in one row, since a row is as tall as its tallest block, and do
  not let a block span rows in `gridWide`: links run along the gaps between rows.
- **`groups`** is the level above regions: four to seven names a person in the business would use, in
  the order work passes through them, each with its regions. Every region goes in exactly one, and the
  build fails otherwise. With groups, a pane of at least 900 by 720 pixels opens on the groups view in
  place of the blocks. See "The groups view" above.

## Findings across areas

A finding across areas is something no single area's file shows: two areas that state different
outcomes for one event, one area relying on what another can undo, a thing several areas meet at that
none describes. Whenever two or more areas are described, and again after any of them is updated:

1. Run `node <collate>/tools/cross.mjs`. It lists every place to read side by side, with a
   question and the statements from each side: a thing two areas describe, a link the index says crosses
   between areas, an outside system two areas reach, an undescribed thing that areas meet at. It decides
   nothing. A problem it reports (two areas both owning a thing fully) is fixed in the area files first.
2. The **Second reader**, as a separate agent, takes each entry in turn with the two area files and the
   code, and answers its question. For each it writes one of: `agree`; `conflict` (the two sides cannot
   both be true, or one relies on what the other undoes), with the path in the code that shows it;
   `gap` (the code does something at this crossing that neither side states), with the code; or
   `cannot tell`, with what would settle it. An entry where one side says nothing is read in the code,
   not passed over: silence at a crossing is where a writer's misses are.
3. The writer puts each `conflict` and `gap` into `map.json` as a finding, with the ids of the statements
   on both sides and `"code": "<file:lines>"`, and each undescribed meeting point as a finding that names
   the thing to describe next. A `gap` also becomes statements in the area that owns the behaviour,
   through the usual fix and re-read. Then set `headline` to the finding a person should see first, and
   rebuild the map.

Findings are read from code, not run, like everything else here: say so when you show them.

A thing two areas describe is drawn once, with both areas' moves, in the area that owns it fully
(`"owned": "partly"` in the other).

The page holds the repository's statements and file paths: treat it as you treat the code.
