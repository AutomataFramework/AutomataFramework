# Roadmap step 9: content files, with plain-word mistakes, live changes, a loading tip and quiet preloading

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes (KIT-a). The slice is built the kit's way:
the Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then
five slice-end units (table under "Units"). Staged because the units wait on each other. Spec and plan: this plan
session, **Opus 5.5, standing in for Fable 5.2** (the owner's card of 2026-12-09 19:15 UTC asks Opus for every
Fable role while Fable is at its usage limit; the coordinator's brief of 19:45 UTC names this session's model and
effort; the session ran at high where Settings name medium for plans, noted by plan audit 1 as N7). Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable 5.2, medium, or Opus 5.5 under the same
card. Builders, fixes and critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium, or Opus
5.5 under the same card. The owner's 2026-12-01 17:21 UTC rule covers the merges. **No unit starts building before
step 8's S8-1 pull request (#193) has merged.** Step 8's slice end and retrospective run beside step 9's build (the
owner's rule of 2026-12-09 14:03 UTC, (2): "the next step's build starts while the current step wraps up"); the slice
lead reads step 8's retrospective audit when it lands and carries any lesson that bites.

Sources: `docs/superpowers/queue.md` rows 9, 9-t and 9-p; the owner's words of 2026-12-09 03:42 UTC (content files
are plain JSON with a schema, checked by `automata check`), 05:36 UTC (quiet preloading), 16:08 UTC (the core
examples go live together after steps 10a to 10c), 16:09 UTC (the example: "a drop down and a text preview and show
how that hot reloads the game") and 18:52 UTC (the mockup, "Yes, build it as drawn"); the old template's part 19
(the loading tip); `2026-12-02-back-on-track-design.md` (what a step is, and step 9's patterns: pipes and filters,
Registry, Factory Method, validation at the boundary, Type Object, Data Locality); `owner-rules.md`; `REVIEW.md`; the
Lessons in `history.md`; the skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`; step 8's
spec as the model. Read at `main` 03d8861, 2026-12-09T19:49Z. Graphify's index is at 69c248d; the content, tools and
shell start files this step reaches did not change between the two, so its answers are used as they are, and where it
holds no edge across packages (a call through `@automataframework/core`) a search of the files is named. Step 8 is not
on `main` yet (#193): every shell line count below is `main`'s plus what step 8's spec plans, and S9-1a counts again on
the slice branch before anything else (task S9-1.1). Once #193 is in, the slice lead reads `main`'s new rules
and lessons against this spec before the build starts.

**Goal:** a game's numbers, colours and levels live in plain JSON files, each kind with its shape written as a plain
JSON Schema file beside them. `automata check` and the running game check them the same way, and every mistake is
named in plain words with its file and line. A changed file shows up in the running game without starting over: a
person making a game sees it the moment they save, and a bad file is named on a card while the game carries on with
the last good one. Files can be grouped by episode and read only when that episode is played. The loading screen can
show one tip. The main menu quietly gets the likely next pick ready. One example shows the live change with a
drop-down of files and their text.

**What is already there (not rebuilt):** `automata.json` lists every content file with its id, kind and path, and
core's `loadGame` reads each one, checks its first three lines (`format`, `id`, `kind`), then its kind's schema where
one is defined, and names a mistake with its file and line (`content/load.ts`, `locate.ts` `parseJson` with `lineOf`,
`problems.ts` `fromZod`); the framework's own kinds (screen, hud, flow, theme, credits, page, episodes, controls) are
Zod schemas added with `defineKind`; a `.toml` file is read too (`toml.ts`, smol-toml); `content(id)` reads a loaded
file from the running game's context; `automata check` runs `loadGame` over `public/` and adds the folder, contrast,
words, flow, start, skills and systems checks; `automata content` lists each file with its shape as JSON Schema
(`z.toJSONSchema`), after running the game's code; the loading screen with its bar, shown after 300 ms
(`loading/Loading.svelte`, `loading.ts`); the shell's Vite plugin, which compiles a game's words and reloads the page
when one changes (`words/plugin.ts`); episodes and editions (`episodes/episodes.ts`), the next episode
(`session.nextEpisode`), the saves and Continue (`session.hasSave`, `newestSave`, `load`); and, from step 8, a kept
round for "Watch the replay" (`host.hasReplay`).

What is missing: a game cannot give its own kinds a shape without code, and `automata check` never runs a game's code,
so a game's own files (the test game's `level`, the starter's `level`) are checked only for their first three lines;
mistakes read as Zod's words ("is not right: Invalid input: expected number, received string"); nothing changes in a
running game until the page is loaded again; every file is read before the menu; the loading screen has only a bar.

**Architecture:** reading a file is a pipe of small filters (Pipes and Filters): read the text, parse it with its
lines, check its first three lines, check its kind's shape, keep it. One function, `checkFile`, is that pipe, and
`loadGame`, `loadEpisode` and the live change all call it (DRY). A game's kinds are data (Type Object): JSON Schema
files that `automata.json` lists, turned into checkers by Zod 4's own `z.fromJSONSchema` (Factory Method), kept per
game in its context beside the framework's kinds (Registry). The words for a mistake come from one table that turns
what the check found into a sentence (`content/say.ts`). A live change goes in through one port the shell offers,
`changeContent(id, text)` (ports and adapters): the Vite plugin's watch is one adapter, the example's text box is
another. After a good change the game's new `reload` group of systems runs once, so a game decides what a change does
to the things already in play (Observer). The menu's preparing of the next pick is a Prototype (the new game made once
and handed over) behind one loader the shell and the episodes share (Service Locator).

**Tech stack:** Koota, Nano Stores, Svelte 5, anime.js for every move, Zod 4 (4.6.6, which has `z.fromJSONSchema`).
No package gains a dependency; core loses one, smol-toml, if the owner says JSON only (D2).

## Product decisions

- **D1, the look of what is new on screen: answered by the owner, 2026-12-09 18:52 UTC, card "Yes, build it as
  drawn".** The mockup, https://claude.ai/artifact/Npx9wMqGZxuxMDLC9A6pWY (source
  `/mnt/project-files/step-9-mockup/index.html`), draws three boards at four sizes (small phone 360 by 640, the same
  phone sideways at 640 by 360 with the example's 212 px game box, tablet 810 by 1080, computer 1280 by 720): 1 the
  example "Change it live" (a drop-down of level files, the file's text beside the game on a wide screen and under it
  upright, a line that says "All good" or names the mistake and its line, the game keeping the last good file); 2 the
  card "A file has a mistake" over a game being made (dev only, at the bottom, with a close button); 3 the loading
  screen with one tip under the bar. Preloading has no picture: no sign, no bar, no wait. It was drawn after the
  owner's words of 16:09 UTC.
- **D2, JSON only: answered by the owner, 2026-12-09 20:16 UTC, card "Drop TOML so game content files are JSON
  only?": "Yes, JSON only".** TOML reading and smol-toml go, and a `.toml` path in `automata.json` is named as a
  mistake (criterion 3). The other answer was "No, keep TOML too".
- Settled by the owner, not reopened: content files are plain JSON plus a schema, checked by `automata check` (03:42
  UTC); the example is a drop-down, a text view and the game changing live (16:09 UTC, drawn as board 1); a loading
  tip from the game's own words with no forced minimum time (old template part 19, card 2026-12-02 15:14 UTC); quiet
  preloading of the likely pick, Continue when there is a save, else New game, with no sign, no bar and no wait (05:36
  UTC); config in `config/`, content in `content/`, `screens/` only for screens (2026-12-02 13:31 UTC); the core
  examples go live together after steps 10a to 10c (16:08 UTC), so step 9's Site row is in preview builds only.

## Outcome

A person making a game writes `content/kinds/level.json`, a plain JSON Schema that says a level has a sky colour, a
square with a speed from 1 to 20, and stars. `automata check` now checks every level file against it and says, for a
typo: "public/content/level.json, line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes."
They run the game with `npm run dev`, change the speed to 9 in their editor and save: the square on screen is faster
at once, where it was, with the stars it caught still caught. They save a broken file: a card at the bottom of the
game says what is wrong and on which line, and the game plays on; they fix it and the card goes away. A player opening
the game sees one tip under the loading bar. On the menu, New game is already made by the time they press it, so the
first frame of play comes at once. On the examples site, "Change it live" lets a visitor pick "Busy day" from a
drop-down and watch nine stars appear, or type a mistake and read which line it is on.

## Layout sketch (`visual-check`; the mockup above is the picture)

```
The example, small phone upright (360 by 640)    The example, computer (1280 by 720)
+--------------------------------+               +-----------------------------------------------------------+
| Change it live      [] [] []   |               | Change it live                       Full screen Mute Code |
| +----------------------------+ |               | +-------------------------------------+ +---------------+ |
| | Stars 1 / 3            [=] | |               | | Stars 1 / 3                     [=] | | [Calm night v]| |
| |    the game's picture      | |               | |                                     | | 1 {           | |
| +----------------------------+ |               | |        the game's picture           | | 2  "format": 1| |
| [ Calm night              v ]  |               | |                                     | | ...           | |
| | 1 {                        | |               | +-------------------------------------+ | (text)        | |
| | 2   "format": 1,           | |               | | Keyboard  Move with the arrow keys  | | o All good.   | |
| | ...  (the file's text)     | |               | +-------------------------------------+ +---------------+ |
| o All good. The game is using this now.        +-----------------------------------------------------------+
| Touch  Use the buttons on the screen           Main action: play. The pane is the example's own; the drop-down
+--------------------------------+               is its first control. Sideways on a small phone the game sits in
                                                 its 212 px box and the pane beside it.

A game being made, any size (dev only)            Loading (any game that lists tips)
+--------------------------------+               +--------------------------------+
| Stars 1 / 3                [=] |               |                                |
|        the game, still playing |               |            Loading             |
| +----------------------------+ |               |   [=============-------]       |
| | A file has a mistake   [X] | |               |  Stars near the edges are      |
| | content/level.json, line 7 | |               |  worth the trip.               |
| | "speed" should be a number,| |               |                                |
| | not "fast". Write it like 4| |               +--------------------------------+
| | The game keeps the last    | |               Main action: none; it leaves the moment the game is ready.
| | good file.                 | |
| +----------------------------+ |
+--------------------------------+
Main action: none (the game goes on). Way out: fix the file, or the cross.
```

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S9-1, Framework. Core and the tools (row 9):

1. **A game's kinds are JSON Schema files.** `automata.json` gains an optional `"kinds"`, a list of `{ "kind",
   "path" }`; each path is a JSON Schema file under `content/kinds/` (`content/kinds/level.json`). `loadGame` reads the
   kinds before the content, turns each into a checker with `z.fromJSONSchema`, and checks every listed file of that
   kind against it. A kind's schema describes the file without its first three lines: `checkFile` checks `format`,
   `id` and `kind` itself (as today) and takes them off before the shape check, so a schema with
   `"additionalProperties": false` need not list them (plan audit N1; the core README and the starter's kind file say
   so). The kinds a game lists are kept in that game's context, not in a
   module-wide map, so two games on one page each check with their own (`apart.test.ts`). The keywords read are the
   ones a game needs: `type` (with `integer`), `properties`, `required`, `additionalProperties`, `items`, `minimum`,
   `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`, `pattern`, `enum`, `const`, `description` and
   `examples`; a kind file that uses another is a mistake named with its line ("This file uses "oneOf", which the game
   cannot check yet."). A kind file that is not JSON, a kind listed twice, a kind the framework already has (one of
   core's own, or of the framework kinds the caller hands `loadGame`, criterion 6: `screen` is the shell's, `level` is
   the game's), and a kind path outside `content/kinds/` are each a mistake with the line in
   `automata.json` that lists it. A file whose kind has no schema is still read as today (first three lines only); see
   criterion 6 for what `automata check` says about it. The framework's kinds are no longer a module-wide map filled by
   `defineKind`: core's own (`controls`, `episodes`) are a plain list in core, and a caller hands `loadGame` any others
   it has (`{ kinds: shellKinds }`, criterion 6), so the same check runs in the shell and in the tools. `defineKind` and
   the shell's `defineShellKinds` go; their callers (core `input/controls.ts`, shell `start/page.ts`, the tests
   `isolation-a`, `isolation-b`, `load`, `apart`, `episodes`, `page`) move to the list or the handed kinds. Unit cases in `kinds.test.ts`: a level that fits passes; each keyword
   above refuses its own breaking value; an unknown keyword; the five mistakes about the kind file; two contexts with
   two different `level` kinds each refuse the other's file.
2. **Every mistake in plain words.** One pure table, `content/say.ts`, turns what a check found into one sentence and
   one fix, and `problems.ts`'s `fromZod` is replaced by it (DRY: one place for the words). It names the field by its
   own name in quotes and, inside a group, the group ("is missing from "square""), shows the wrong value as it was
   written, and gives the fix in a short sentence:
   - wrong kind of value: `"speed" should be a number, not "fast".` Fix: `Write it like 4, with no quotes.` (the
     example value is the schema's first `examples` entry where there is one, else the fix is left out); the same for
     text, true or false, a list and a group;
   - a whole number: `"count" should be a whole number, not 2.5.`;
   - too small or too big: `"size" is 4, but the least it can be is 10.` and `"size" is 400, but the most it can be is
     160.`; the same for a text's length and a list's length ("has 0 things, but needs at least 1");
   - not one of a list: `"mode" should be "easy" or "hard", not "medium".`;
   - not the right form (a `pattern`): `"colour" should look like "#ffe92e", not "yellow".` (from `examples`; with
     none, `"colour" is not written the right way.`);
   - missing: `"speed" is missing from "square".` Fix: `Add "speed" to "square".`;
   - not known: `"sped" is not something a level file has.` Fix: `Did you mean "speed"?` when one known name is within
     two letters, else `Take it out.`;
   - not JSON: `This is not a file the game can read yet.` Fix: `Look for a missing comma, quote or bracket near line
     7.` (the line is the parser's, today's `parseJson` already finds it);
   - the framework's own refinements (`episodes`, `flow`) keep the sentences they write today.
   A unit case reads every sentence the table can make, over a fixture set of twelve broken files, and fails on any of
   these words: "invalid", "expected", "received", "schema", "zod", "type", "undefined", "NaN", "object", "array",
   "string", "boolean" (a check that fails by itself; `say.test.ts`). Every sentence starts with a capital or a quote
   and ends with a full stop. The tests of today that read the old words change to the new words, and each is named in
   the pull request: a search at 03d8861 for "is not right" and "I did not understand" finds them in core's
   `load.test.ts` only; the builder searches again on the slice branch and names what it finds (plan audit N5). The words are English, as `automata check`'s are today (calls made in writing).
3. **JSON only (D2, the owner's answer).** `toml.ts`, its tests and fixtures (core's, and the shell's
   `tests/features/formats/toml.test.ts` and `tests/fixtures/toml/`, deleted in the same commit, plan audit I4), the `.toml` branch in
   `load.ts`, smol-toml in core's `package.json` and the lockfile, `'smol-toml'` in the shell's `external` list and in
   `build.test.ts`'s runtime list, `node-only.test.ts`'s list, and the TOML row of `features.md` go; the `this-repo`
   skill's stack line says "Zod 4 + JSON for content" (an edit of the repo's own skill made with the code it
   describes, so it takes S9-1's lane 2; plan audit N4). A path in
   `automata.json` that does not end in `.json` is a mistake: `content/level.toml is not a JSON file.` Fix: `Write it as
   JSON, in content/level.json.` (unit case). `tests/scripts/select-browser-tests.test.ts` names `toml.test.ts` as a
   sample path: its two cases are changed to another test file of the same kind, and that change is named (a check
   edited because the file it named is gone, not to pass).
4. **One way to check a file, and a change taken live.** `checkFile(text, entry, kinds)` (core) is the pipe of
   criterion 1 and 2 for one file's text: parse, first three lines, the id and kind match `automata.json`, the kind's
   shape. `loadGame` calls it for every file. `replaceContent(id, text, own)` (core, exported) runs it on new text for a
   listed id: when it passes, the running game's `content(id)` gives the new value and a mark is left in the context;
   when it fails, nothing changes and the problems come back. `takeReloaded(own)` gives the ids changed since it was
   last taken and clears them (as `takeCheckpoint` does). A game's systems gain a group, `reload`, that runs once with
   the state and no inputs when a change is taken (`runReload(game, state)`, core), and never inside `step`; a game
   with no `reload` group does nothing more. Unit cases: a good change is read by `content(id)` and the group runs once;
   a bad one keeps the old value and gives the problems with the line; an id that is not listed, and text whose `id` or
   `kind` differs, are mistakes; two changes before one take run the group once; the hash of a play that has no change
   is the same as today; two contexts are apart.
5. **Files by episode, read when needed.** A content entry in `automata.json` may name `"episode": "<id>"`.
   `loadGame(read, into, { later: true })` reads every file but those; without `later` it reads them all, as today
   (`automata check`, `automata play`, 2D `run` and the tests keep working unchanged). `loadEpisode(read, episode,
   own)` reads that episode's files through `checkFile`, once: a second call reads nothing, and two calls at once share
   one read. `episodeLoaded(episode, own)` says whether it is in. `content(id)` of a file whose episode is not read yet
   throws `"level-2" belongs to episode "two", which is not loaded yet.` An `episode` that the game's episodes file
   does not name, or an `episode` in a game with no episodes file, is a mistake with its line in `automata.json`. Unit
   cases for each sentence, with a read counter. Reading must come before a state is made: a game's `init` and start
   systems read `content(id)` (the test game's `game.ts` lines 69 and 188), so nothing in the shell makes a state for
   an episode before `loadEpisode` for it has finished (criteria 11, 13, 14).

Unit S9-1, Framework. `automata check` and the starter (row 9):

6. **`automata check` checks a game's own files.** The shell gains a third entry, `@automataframework/shell/kinds`
   (`src/kinds.ts`, built as `dist/kinds.js`), which exports `shellKinds`, the shell's kinds by name (`screen`, `hud`,
   `flow`, `theme`, `credits`, `page`) as `formats.ts` defines them; it imports only core and Zod, so it runs in Node
   (the build test reads that `dist/kinds.js` imports no Svelte). The shell's `loadFiles` hands it to `loadGame` as `{
   kinds: shellKinds }`. The tools find the shell beside the game as `check/words.ts` finds its words today (one helper,
   `check/shell.ts` `findShell(cwd)`, which `words.ts` then uses too: DRY), import its `kinds` entry (else, in this
   repo's own tests, `packages/shell/src/kinds.ts`), and hand the same kinds to `loadGame`; a game with no shell gets
   core's kinds only. Through `loadGame` `automata check` now checks every file of a kind the game lists against its
   schema (criterion 1), with the words of criterion 2. A listed file of a kind that is neither the
   framework's nor in `"kinds"` is a mistake: `"level" files have no shape written down yet.` Fix: `Write one in
   public/content/kinds/level.json (run automata content to see what it starts with).` The folder check
   (`check/layout.ts`) also places each kind file in `content/kinds/`. `automata content` reads the game's kinds from
   `automata.json` and the framework's from core and `findShell`, and no longer runs the game's code (its answer keeps
   its form: each file with its id, kind, path and shape). The starter template gains `public/content/kinds/level.json` for its level, listed in its
   `automata.json`, and the shell's test game gains the same for its `level` and `level-2`, so both pass `automata
   check`; every reader of the template is run (`scripts/check-line-budgets.ts`, the tools' `templateGame`, the
   `newcomer` journey, `automata check`, `REVIEW.md`'s rule for a changed template). Unit cases in the tools' check
   tests: a level with a typo in the starter is named with its line; a kind with no schema is named; a kind file in
   `content/` is moved by the layout check's fix; `automata check` on the test game names no screen, HUD, flow, theme,
   credits or page file; `automata content` on the test game gives a screen file's shape as today (plan audit I1).

Unit S9-1, Framework. The shell (rows 9 and 9-t, and board 2):

7. **One port for a change.** `startGame` gives back `{ events, changeContent }`, where `changeContent(id, text)`
   calls core's `replaceContent` for the game and returns its problems or `ok`; the same function is on the game's
   `window.__automata` (the handle the tools and tests already drive a game by), where the plugin's script finds it. After a good change, on the next frame
   the session takes it (`takeReloaded`) and, if a game is in play or paused, runs the `reload` group once, between
   two steps, then draws; on a menu the change is kept and the next play uses it. A good change also drops the round
   kept for a replay (step 8: `host.hasReplay` is false after it), because the round would no longer play back the
   same; the saves are not written. `session.test.ts` cases: the group runs once in play, once on resume after a change
   made in pause, never on a menu; the kept round is dropped; nothing is saved.
8. **A changed file shows in the game being made.** The shell's Vite plugin (`automata()`, in `vite.ts`) adds a
   watch while the game runs with `npm run dev`, and only then (the plugin part has `apply: 'serve'`): when a file
   under `public/` that `automata.json` lists as content changes, and its kind is one of the game's own kinds (in
   `"kinds"`) or one with no schema, the plugin sends its id and text to the page, where a small script the plugin
   adds hands it to `window.__automata.changeContent`. That script and the card of criterion 9 live in a fourth shell
   entry, `@automataframework/shell/live` (`src/live.ts`, built as `dist/live.js`: `live/client.ts`,
   `live/MistakeCard.svelte` and `live/words.ts`, the card's three words in six languages), which only the plugin's
   `serve` script imports (as `transformIndexHtml` adds the words script today); nothing that `src/index.ts` imports
   reaches it (an architecture case reads the import graph). The card finds the game's box by a mark the shell puts on
   it (`data-automata="box"` on what `openBox` makes) and the language by the page's `lang`, which the shell sets. A change to `automata.json`, to a kind file, or to a screen, HUD, flow, page,
   theme, controls, credits or episodes file loads the page again, as a words file does today. The script the plugin
   adds and the card of criterion 9 are not in a game's build: a test builds the test game and finds neither the
   plugin's event name nor the card's words nor `live.js` in its output. Unit cases on the plugin with a stand-in server: which
   change is sent, which loads the page, which is ignored (a file not listed). The journey `live-content.spec.ts` runs
   the test game on Vite's dev server (a Playwright project of its own with its own `webServer`, started only when that
   project runs, so no other piece pays for it; its CI time named in the pull request; plan audit N6), plays, writes a changed `content/level.json` (a star moved) and reads within 2 s
   that the star is where the file says, that the page was not loaded again (a mark left on `window` is still there),
   and that the tick went on from where it was.
9. **The card for a mistake (board 2).** When a sent file fails, a card shows at the bottom of the game, over it:
   "A file has a mistake", then the file and line ("content/level.json, line 7"), the sentence and its fix from
   criterion 2, and "The game keeps the last good file."; with a close button (the shell's cross, named "Close").
   The game goes on with the last good file and the card does not take the focus, so keys and the pad still play; the
   cross is reached with Tab. It goes when a good version of that file arrives, or with the cross; a second mistake
   replaces the first. It only ever shows through the plugin's script, so players never see it (criterion 8's build
   test). Measured at the three sizes and at 640 by 360 inside the Examples' 212 px game box (`REVIEW.md`), in English
   and Spanish at Normal text and in Spanish at the biggest: the card is whole inside the game's box; it does not
   cover the HUD's chip or the pause button; the cross is at least 44 by 44 px; no word is cut or broken mid-word.
   `live-content.spec.ts` writes a broken file, reads the card's words and line, reads that the game's tick still
   rises, writes the file fixed and reads that the card is gone and the change taken.
10. **One tip while it loads (row 9-t, board 3).** The page file (`config/page.json`) gains an optional
    `"loadingTips"`, a list of the names of the game's own words. When it lists any, the loading screen shows one under
    the bar, picked at random each time the screen shows, in the player's language, once the page file is read (until
    then the bar alone; the screen already waits 300 ms before it shows anything). A tip adds no wait: the screen goes
    the moment the game is ready, as today. A game with no `loadingTips` looks as it does today. `automata check`
    names, with file and line, a tip word the game never wrote in one of its languages, and an empty list. Unit cases:
    the pick is one of the list; no list, no tip; the screen's leaving does not wait on the tip. Measured on the three
    sizes and in the 212 px box, in English, Spanish and Japanese at Normal text and in Spanish at the biggest: the tip
    is whole, under the bar, and no word is cut or broken mid-word. The journey `loading-tip.spec.ts` slows the test
    game's files on the network, reads a tip from the test game's list under the bar, and reads the menu once the
    files are in.
11. **Episode files read when the episode starts.** The shell loads with `later: true` (criterion 5), then reads the
    first episode the edition opens (`loadEpisode`) before it makes the session, still behind the first loading screen,
    because `createSession` makes its first state at once (`let current = begin(1)`, `play/session.ts` line 128) and a
    game's `init` reads its level. New game,
    Continue, a load from the saves and the next episode first read the episode they play, if it is not read yet,
    behind the loading screen (with its tip; nothing shows for a read under 300 ms). A file that fails to read is said
    on the page as any file's mistake is today. The test game lists `content/level.json` as episode `one` and
    `content/level-2.json` as episode `two`. The journey `episode-files.spec.ts` reads the network: `level-2.json` is
    not fetched before episode two is played in the ultimate edition, then fetched once; playing episode two again
    fetches nothing. A game whose files name no episode is read as today (unit case: the same reads, in the same order).
    So `session.load(slot)` and `session.nextEpisode()` become async: each awaits its episode's read, then makes the
    state; `navigate.ts` awaits them. Unit case (`session.test.ts`, plan audit I3): a stand-in game whose `init` and
    start system read its episode's file starts under `later: true` from the menu, by New game, by Continue into
    episode two, and by the next episode, with no throw, each reading its file once.

Unit S9-1, Framework. Quiet preloading (row 9-p):

12. **The guess (9-p a).** A pure `guessNext(hasSave)` in the new `preload/guess.ts`: `continue` when a save exists,
    else `new-game`, the same rule the menu uses for its main button. Unit cases.
13. **The pick made before the press (9-p b).** Once the menu has drawn its first frame, the shell makes the guessed
    pick ready once, while nothing else is being done (the browser's idle time, or a short timer where Safari has no
    idle callback): for New game, the new game's state, its seed drawn when the pick is made (`newSeed`, `session.ts` line 32) and
    kept for the press, its start systems run;
    for Continue, the newest save read, checked and put back into a state. The press of that button hands the ready
    state over, so the first step runs on the next frame. One helper in `play/`, `startPlay(pick, ready?)`, is behind
    New game, Continue and the guess (DRY: not three ways to start). A ready pick is dropped and made fresh when what
    it was made from changes: the saves list, a setting, the language, the edition. Pressing the other button starts as
    today. Saves, the state hash and replays do not change: a unit case reads the same hash at tick 300 for a game
    started from a ready pick and one started fresh, both ways; others read a ready pick dropped on each change. The
    journey `preload.spec.ts` on the small phone counts the frames from the press to the first frame of play, guessed
    and not guessed, both ways, and writes the four numbers into the pull request body (a number to read, not a gate);
    it reads that the guessed pick starts within 2 frames of the press.
14. **The guessed episode's files read on the menu (9-p d).** After the menu's first frame, the guessed pick's
    episode files (criterion 5) are read one at a time through the same `loadEpisode` (one loader: a read done is
    kept, never done twice), and only once they are in is the pick of criterion 13 made (no state before its files,
    criterion 5). No sign, no bar, no wait: if a read is not done by the press, the press shows the loading screen as
    criterion 11 says. `episode-files.spec.ts`: with no save, New game's episode (one) was read before the menu
    (criterion 11), so nothing is fetched on the menu and New game shows no loading screen; with a save in episode two,
    `level-2.json` is fetched after the menu shows and before Continue is pressed, and Continue shows no loading
    screen.
    Row 9-p's part (c), sending pictures to the screen's memory before the first frame needs them, moves to the 2D
    batch as row 12-p (step 12, sprites), where pictures are the thing being built.

Unit S9-1, Framework. The whole:

15. **The quality bar.** Every new shell word is in all six languages and follows a language change at once; each of
    7 to 14 that a person can see has a journey on the device matrix with a row in `docs/superpowers/features.md`.
    Lint, typecheck, the unit tests and the line budgets pass. The edge cases under "Edge cases" each have their test.
    No existing journey step changes but those named, with why, in the pull request. A game that asks for none of this
    does none of its work, shown by cases that fail by themselves, not by a clock: with no `"kinds"`, `loadGame` reads
    no kind file; with no change, `runReload` is never called (a spy); with no `episode` on any file, `loadEpisode`
    reads nothing; with no `loadingTips`, the loading screen is the one of today (its markup unchanged); in a build,
    the plugin's script is absent (criterion 8).

Unit S9-2, Examples:

16. `examples/core/change-it-live` is board 1, a small game on the framework's own stack: the square and the stars are
    Koota entities with `position2D`; the stars caught are in the store and on the HUD as "Stars n / m" in the game's
    own words. Its level is a kind of its own, `level`, with its schema in `content/kinds/level.json` (a sky colour, a
    square with speed 1 to 20, size 10 to 160 and colour, stars with count 0 to 12 and colour, each colour a pattern
    with an `examples` value). Its systems read the square's speed, size and colour from `content('level')` each tick,
    and its `reload` group keeps the square where it is, keeps the stars caught caught, and adds or takes away stars to
    match the new count. Beside the game on a wide screen and sideways, and under it upright, is the example's own pane
    (its own page code, not a shell part): a drop-down of "Calm night", "Busy day", "Giant square" (the game's three
    listed level files, read as text) and "One with a mistake" (calm night with `"speed": "fast"`, made in the pane's
    code); the file's text in a box with line numbers that a visitor can type in; and a line under it that says "All
    good. The game is using this now." or "Line 7:" with criterion 2's sentence and "The game keeps the last good
    file.", with the line's number marked in the box. Each pick and each typed change goes to `changeContent`; picking
    a file with a mistake brings its line into view. It has the top bar, "Click to try" and the controls strip; six
    languages for its own words (the mistake sentences are core's, in English). Its README says what it shows, how a
    kind's schema is written, what `reload` is for, how `npm run dev` takes a saved file live, and its patterns, in the
    form of step 8's. Harness cases, each a row in the Examples feature map, on the three sizes: play is seen 0.5 s and
    3.5 s apart and the square moved; "Busy day" gives nine stars and a faster square (ticks to cross a fixed distance
    read twice) and the stars caught before stay caught; "One with a mistake" shows "Line 7" and the game's square
    keeps its speed; typing 9 for the speed takes it; the pane and the game's box never meet, in the 212 px box too; on
    the upright small phone the drop-down, the text and the line all show with the game above; with keys alone the
    drop-down, the text and the game are each reached. S9-2 also writes a schema for every other example's own kinds so
    `automata check` passes for each (criterion 6), moves every example to the new packages, runs every example's
    harness cases, and puts each changed picture on the screens page. The pull request has its playable preview link.

Unit S9-3, Site:

17. The examples list has a row for it after step 8's, shown as that row is (in preview builds only until the core
    batch goes live after steps 10a to 10c), with a test that the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

18. As step 8's criterion 27: the walk's audit has one line per step of every journey the slice added or changed, each
    PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of the example's
    pane and of a game started from the menu with and without a save; the design round's reviewer looked at every
    screenshot of the changed screens at the three sizes and its Important findings are fixed and looked at again; the
    owner got one screens page link and the steps for their own walk (on the iPad and the Mac), and their approval of
    each changed picture is a line under "Approved screens" in `history.md`; the retrospective's audit names every loop
    and each lesson's home, or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** An editor that saves a file in two writes sends a half file first: the card
  names it and the next, whole write takes it and the card goes (`live-content.spec.ts` writes half a file, then the
  rest). A change saved while the page is hidden is taken when it shows again (the journey hides the page, writes,
  shows it, reads the change). A visitor who reloads the example mid-typing gets "Calm night" back, as on any first
  visit (harness case). Leaving the menu by pressing the other button while the guess is being made: the guess is
  dropped and the press works as today (criterion 13's unit case).
- **A slow or failed network.** An episode read that is slow shows the loading screen with its tip (criterion 11's
  journey delays `level-2.json` by 2 s); one that fails says so on the page with the file's name, as a missing file
  does today (the journey aborts it). A read on the menu that fails (criterion 14) is forgotten, and the press reads it
  again behind the loading screen (the journey aborts the first and lets the second through). The example's pane
  fetches nothing when a file is picked or typed: its three files are read at start with the game's, so going offline
  after the start changes nothing (harness case with 0 failed and 0 new requests).
- **The smallest phone.** Criteria 9, 10 and 16 are measured on the small phone, upright and sideways, and at 640 by
  360 inside the Examples' 212 px game box (`REVIEW.md`), where a word broken mid-word is a cut word: the card whole in
  the box, the tip whole under the bar, the example's pane beside the 212 px box with its drop-down at least 44 px tall
  and at least three lines of text showing.
- **Safari's engine.** Safari has no `requestIdleCallback`, so criterion 13's fallback timer is what runs there; a
  textarea's scroll and a `<select>` differ there too. `preload.spec.ts`, `loading-tip.spec.ts` and
  `episode-files.spec.ts` run on the `tablet` profile (an iPad on WebKit) in CI's browser job, named in the pull
  request; `live-content.spec.ts` needs Vite's dev server and runs on `computer` only (a person makes a game on a
  computer), and on WebKit it is "assumed to pass, not tested" until the owner's walk (SE-4) opens a game being made in
  the Mac's Safari. The example's harness cases run on WebKit as every example's do.

## Boundaries

- Not built: a content editor in the shell or the debug window (the example's pane is the example's own page code);
  saving a change made in the example's pane anywhere; a live change to screens, the HUD, the flow, the theme, the
  page, controls, credits, episodes, `automata.json` or a kind file (each loads the page again, criterion 8); a live
  change to pictures, sounds or fonts; live changes in a built game, or from anywhere but the Vite plugin and a page's
  own call to `changeContent`; mistakes in languages other than English; JSON Schema keywords beyond criterion 1's
  list (`oneOf`, `anyOf`, `$ref`, `if`, formats); a schema for the framework's own kinds as JSON files (they stay Zod
  in code, where the framework's tests hold them); TOML (D2); comments in JSON; reading part of a level, or files by
  anything but episode; unloading an episode's files once read; a sign that the menu is preparing; more than one guess
  at a time; pictures sent to the screen's memory early (row 12-p); a tip list per episode; a tip with a picture; a
  forced minimum time on the loading screen.
- Not changed: a state's JSON, its hash, saves, `Play` files and the tools' commands but `check` and `content`; the
  first three lines of a content file; how the framework's kinds are written; the flow file; the loading screen's 300 ms
  wait and its bar; the menu's buttons and how they read; `automata play`, `record`, `replay` and 2D `run`, which read
  every file at start as today.
- The starter gains its level's schema file and its line in `automata.json`, nothing else.
- Budget: S9-1 about 11 hours of builder time across its three parts (the words change several tests' expected
  sentences), S9-2 about 5, S9-3 about 1, the slice end about 5 across its threads. Overrun is twice that. Gauntlet
  critique rounds: at most 2 a piece (owner, 2026-12-09 14:03 UTC), then a queue row for what is left.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S9-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`, `packages/tools/`, the starter template, root lockfile) | this spec merged; step 8's #193 merged | the files under "Files, S9-1", shared out among three builder threads under "Building S9-1 in parallel" | criteria 1 to 15 | 1 to 15 |
| S9-2 | Examples, lane 2 (root `package.json`) | S9-1 merged and its `preview` packages on npm | `examples/core/change-it-live/`, its harness cases and feature-map rows, the other examples' kind files, the `@automataframework/*` versions | the example | 16 |
| S9-3 | Site, lane 2 (`src/`) | S9-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 17 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S9-1 to S9-3 merged and green | `audits/<date>-step-9-content-files-e2e-walk.md` | every step PASS | 18 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium, or Opus 5.5 while Fable is out); fixes by the unit's builder | S9-1 to S9-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 18 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 18 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps written for the owner (iPad and Mac, on the preview links): open "Change it live", pick each file, type a mistake and fix it; start a game with and without a save; on the Mac, run the starter with `npm run dev` through Remote Control, change its level and save, then save a mistake and read the card (Safari too) | the owner's word, and the "Approved screens" line | 18 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit (`staged-path`, Slice end); it does not wait for SE-3 or SE-4 | `audits/<date>-step-9-content-files-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 18 |

S9-1 is one pull request, S9-2 one, S9-3 one. S9-2 and S9-3 are small and their approach is plain: each builder writes
its own short plan in its pull request body from criteria 16 and 17, following step 8's example and its Site row, with
its repo's `this-repo` and `verify` skills. A changed picture in S9-1 goes on the screens page for the owner before
that pull request merges (`visual-check`); the mockup's approval is not a picture's approval. SE-3 is the whole
slice's page. Step 10 is planned while step 9 wraps up; step 10's build starts when SE-5's pull request is open, or
nothing was learned. S9-2 starts with the Examples pin on the `preview` packages that S9-1 published, and the walk and
the design round read that pin against npm's `preview` tag before they judge (`history.md`, Lessons).

## Building S9-1 in parallel (owner, 2026-12-08 19:48 UTC and card 19:58 UTC: one shared branch)

S9-1 is cut into three parts that own different files, so no two threads write the same file. Each part is a builder
thread (Opus 5.5, medium). The slice ships as one branch and one pull request with one review. The rules are steps
5 to 8's (`history.md`, Lessons: keep it): every part pushes to the one slice branch (the branch of the first thread
the coordinator starts, named in every later brief with the owner's answer of 2026-12-08 19:58 UTC, "All push to one
shared branch", which is each thread's permission to push there); a part commits only files it owns and names its
part first in each commit's subject ("S9-1b: ..."); before each push it fetches the slice branch and merges it in
with a merge commit, never a rebase or a force-push, and a merge that is not clean means a part wrote a file it does
not own: it stops and tells the coordinator; each part keeps its four live-state lines in its own file,
`docs/superpowers/live/<slice branch>-<part>.md`, and deletes it in the commit where it reports. At most 2 parts write
at once: the slice lead takes one of the 3 code-writing places (`gauntlet`).

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S9-1a, core and the tools | at once | everything under `packages/core/src/features/content/` (with new `say.ts`; `toml.ts` deleted), `content/manifest.ts`'s `kinds` and `episode`, `game/systems.ts` (the `reload` group), `game/game.ts` (`runReload`), `context/context.ts` (the kinds, the reloaded ids and the episodes read, per game), `packages/core/src/index.ts`, `packages/core/package.json`, `pnpm-lock.yaml`, `packages/core/README.md`, `input/controls.ts` (its kind into core's list), and their tests (with `node-only.test.ts`, `apart.test.ts`, `episodes.test.ts`, `isolation-a.test.ts`, `isolation-b.test.ts`); the shell's `tests/features/formats/toml.test.ts` and `tests/fixtures/toml/`, deleted with TOML (I4); `packages/tools/src/features/check/` (with new `shell.ts`), `packages/tools/src/features/commands/check.ts` and `commands/content.ts`, `packages/tools/README.md` and their tests; the starter's `public/automata.json` and new `public/content/kinds/level.json`; the test game's `public/automata.json` (its `kinds`, each file's `episode`, and a listed page file), new `public/content/kinds/level.json` and new `public/config/page.json` with its `loadingTips` (criterion 10); the tools' check of the tip words (`check/words.ts`); `tests/scripts/select-browser-tests.test.ts` (criterion 3); `.claude/skills/this-repo/SKILL.md`'s stack line | S9-1.1 (its count), S9-1.2, S9-1.3 | core's and the tools' unit tests, typecheck, the budgets, the `newcomer` journey, `automata check` on the starter and the test game |
| S9-1b, the shell's live change and tip | at once, beside S9-1a | `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` (the parts below); new feature folder `live/` (`live.ts`, `client.ts`, `MistakeCard.svelte`, `words.ts`, `plugin.ts`) and its tests; the new entries `src/kinds.ts` and `src/live.ts`, `src/vite.ts`, and the `exports` of `packages/shell/package.json`; `formats/formats.ts` (`shellKinds` in place of `defineShellKinds`, and `loadingTips` on the page); `start/page.ts` (`later: true` and the kinds handed to `loadGame`) and `tests/features/formats/page.test.ts`; `loading/` and its tests; `start/start.ts` and `make-host/make-host.ts` for the port, the card and the tip (its lines first, see below); `vite.config.ts` (the two new entries; smol-toml out) and `tests/build.test.ts` (criteria 3, 6 and 8); the test game's own words for the two tips in its `messages/`; the journeys `live-content.spec.ts` and `loading-tip.spec.ts` with their feature-map rows; `playwright.config.ts` | S9-1.1 (its count), S9-1.4, S9-1.5 | the architecture test, the line budgets counted and compared with "The shell's parts", typecheck, every shell unit test, its two journeys, the build test |
| S9-1c, episodes and preloading in the shell (owns the pull request) | when S9-1a and S9-1b have reported their checks green on the slice branch | new feature folder `preload/` (`guess.ts`, `prepare.ts`) and its tests; everything under `play/` (`startPlay`, the ready pick taken, the reload run, the kept round dropped) and its tests; `navigate/navigate.ts` (the reads before New game, Continue, a load and the next episode); `next-episode/`; `start/start.ts` and `make-host/make-host.ts` after S9-1b's lines; the journeys `episode-files.spec.ts` and `preload.spec.ts` with their feature-map rows | S9-1.6, S9-1.7, S9-1.8 | everything in S9-1.8, on the slice branch with all three parts in |

- After S9-1b has reported, `start/start.ts` and `make-host/make-host.ts` are S9-1c's; `parts.ts`,
  `formats/formats.ts`, `playwright.config.ts` and `live/` stay S9-1b's, and no later part edits them: a word, a
  part or a profile found missing goes to the coordinator, who has S9-1b's thread add it.
- S9-1b's first commit is the `kinds` entry: `src/kinds.ts`, `shellKinds` in `formats.ts`, the entry in
  `vite.config.ts` and `package.json`, and `page.ts` handing `{ kinds: shellKinds }` to `loadGame` (with core's
  `kinds` option, which S9-1a lands first in its own first commit). S9-1a removes `defineKind` only after that commit
  is merged into its branch, so the slice branch is never red between the two; its tools helper `findShell` reads the
  entry this spec names.
- This spec fixes what the parts read from each other, so they can start from its words: core's new exports are
  `checkFile`, `replaceContent`, `takeReloaded`, `runReload`, `loadEpisode`, `episodeLoaded` and `loadGame`'s third
  argument `{ later?: boolean; kinds?: Record<string, ZodType> }`, as criteria 1 to 5 word them, and `Systems` gains `reload`. Until S9-1a's commits are
  on the slice branch, S9-1b builds against a stand-in for `replaceContent` in its own tests only.
- `docs/superpowers/features.md` is the one file all three parts add rows to, each at the end of a different section,
  so their lines never meet: S9-1a at the end of "Changing a game's files", S9-1b at the end of "The page around the
  game", S9-1c at the end of "Playing through the shell".
- The test game's `public/automata.json` and `public/config/page.json` are S9-1a's alone; S9-1b writes the two tips'
  words, and S9-1c's journeys only read them.
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- The coordinator starts S9-1a and S9-1b together; S9-1c when both have reported. S9-1c opens the draft pull request
  from the slice branch when it starts, and is the one thread that rewrites its body after the last part's last fix
  (every part's readers under `## Reaches`, every changed check named), marks it ready, answers the review and queues
  the merge; it also checks that no live-state file is left. Fixes after the review go to the part that owns the
  file. When a part reports, the coordinator sends the lead the report with its commit and starts the critic that
  part's row names, in the same turn (`history.md`, Lessons).

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "Content files that are plain JSON, each kind's shape a plain JSON Schema file that `automata check` and
  the game both use; every mistake in plain words with its file and line; a changed file taken live in a game being
  made, with a card for a bad one; files read by episode when needed; one tip on the loading screen; the menu's likely
  pick made ready before the press; and the example `change-it-live`, as
  `docs/superpowers/specs/2026-12-09-step-9-content-files-design.md` says."
- `[OPTIONAL REFERENCES]`: the spec's criteria and the mockup, https://claude.ai/artifact/Npx9wMqGZxuxMDLC9A6pWY; no
  other game (the plan's checks and the mockup are the bar, the owner's answer for steps 5 to 8).
- The line that travels with the lead: "Each piece gets at most 2 critique rounds; what a critic still finds then
  becomes a `queue.md` row and does not hold the step (the owner's rule of 2026-12-09 14:03 UTC, (1)). Report the bar
  reached, the evidence and what is left."
- The lead only reads. It splits each unit into the smallest pieces that can be judged alone and writes each builder's
  and critic's brief; the coordinator starts them (Opus 5.5, medium) as threads, at most 5 at once and 3 writing, the
  lead among the 3. A critic of the card or the tip also drives a real example built against the branch at Normal and
  Bigger text 2, with the dyslexia-friendly letters, in English and Spanish (`history.md`, Lessons).
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer after the Gauntlet's last
  round, and a fix nobody judged never passes.

## The shell's parts (`packages/shell/tests/parts.ts`)

Counted at 03d8861 with `bun scripts/check-line-budgets.ts`; "after step 8" adds what step 8's spec plans (its parts
`replay`, `fold`, `root`, and its lines in `pieces`, `play`, `navigate`, `start`, `facade`). S9-1a and S9-1b count
again on the slice branch first. A style sheet and the message files are not counted. The owner's rule of 2026-12-02
15:39 UTC: a part near its budget is split, not raised.

| Part | Features, in layer order | Lines at 03d8861 | After step 8, about | After step 9, about | Budget |
|---|---|---|---|---|---|
| `base` | formats, words, bus, settings | 774 | 790 | 793 (`loadingTips` 3) | 800 |
| `pieces` | parts, error, host, hud, frame-counter, startup (`loading` leaves) | 767 | 777 | 705 (`loading` out, 72) | 768 |
| `loading` (new) | loading | 0 | 0 | 90 (moved in 72, the tip 18) | 120 |
| `live` (new) | live | 0 | 0 | 180 (`live.ts` 30, `client.ts` 25, `MistakeCard.svelte` 60, `words.ts` 15, `plugin.ts` 50) | 200 |
| `preload` (new) | preload | 0 | 0 | 60 (`guess.ts` 10, `prepare.ts` 50) | 100 |
| `play` | play | 321 | 330 | 345 (`startPlay` 10, the reload run and the round dropped 5) | 350 |
| `navigate` | navigate, next-episode | 418 | 425 | 437 (the episode read before each start 12) | 450 |
| `facade` | make-host | 208 | 216 | 222 (the port, the card, the ready pick 6) | 250 |
| `start` | start | 700 | 664 | 684 (the port 6, the plugin's script read 4, `later` and the episode loader 6, the preload begun 4) | 700 |

In the layer list of `tests/architecture.test.ts`, `loading` stays where `pieces` puts it today (it imports only
`parts` and `theme`); `live` goes after `pieces` and before `screens` (it imports `formats`, `theme`, `host`, `parts`
and core's types); `live/client.ts`, `MistakeCard.svelte` and `words.ts` are imported only by `src/live.ts`, and an
architecture case reads that nothing `src/index.ts` imports reaches them (criterion 8); `preload` goes after `saves-screen` and before `play` (it imports core and `settings`, all below
it). `live/plugin.ts` runs in Node at a game's dev server and imports only Vite's types and Node's modules, as
`words/plugin.ts` does. The first test's name, which spells the list out, changes with it. The parts not in the table
gain no line. The budgets in all go up by 420 (120 for `loading`, 200 for `live`, 100 for `preload`); `pieces` keeps its
budget. `start` is the tight one: if S9-1b's count after step 8 leaves it less than 36 lines, `start` is split (the owner's
rule of 2026-12-09 14:23 UTC: "if it goes over budget split it, do not ask me"), the new part and its budget named in
the pull request, never a quiet move of lines and never a raise. Outside the shell: core (2957 of 3500 at 03d8861, about 3,110
after step 8) gains about 190 lines and loses 48 (`toml.ts`), about 3,250; the tools (1612 of 3000) gain about 25.

## Reaches (Graphify at 69c248d, and where it holds no edge, a search of the files, named)

- Core `content/load.ts` `loadGame`: called by 2d `run/run.ts` `start` (line 83), shell `start/page.ts` `loadFiles`
  (line 44), tools `commands/check.ts` `gate` (line 21) and `commands/play.ts` `loadCode` (line 26); its tests are
  `load.test.ts`, `apart.test.ts`, `episodes.test.ts`, shell `formats/page.test.ts` and `formats/toml.test.ts`
  (Graphify). Its third argument is optional, so each caller but the shell's is unchanged.
- Core `content/kinds.ts` `defineKind`: called by core `input/controls.ts` (line 169), shell `formats/formats.ts`
  `defineShellKinds` (lines 259 to 270), and the tests `isolation-a`, `isolation-b`, `load`, `apart`, `episodes`
  (Graphify). Its `schemas` map is read by tools `commands/content.ts` (search). Both go (criterion 1): `controls` and
  `episodes` into core's list, the shell's kinds into `shellKinds`, handed to `loadGame` by the shell's `loadFiles` and
  by the tools through `findShell` (criterion 6); each caller and test named here moves with them.
- Shell `formats/formats.ts` `defineShellKinds`: called by shell `loadFiles`, `page.test.ts` and `toml.test.ts`
  (Graphify at 03d8861, as plan audit 1 read it); it becomes the exported record `shellKinds`. The shell's
  `package.json` `exports` gains `./kinds` and `./live`: their readers are the tools (`findShell`) and the plugin's
  `serve` script; `tests/build.test.ts` reads the built files.
- Core `content/problems.ts` `fromZod`: called only by `load.ts` (search); replaced by `say.ts`. Every test that reads a
  mistake's words is reached: core `load.test.ts`, `episodes.test.ts`; shell `page.test.ts`; tools `check` tests; the
  shell journey `page.spec.ts` (search for "is not right" and "is missing").
- Core `content/toml.ts` `parseToml`: called by `load.ts`; tests `toml.test.ts` (shell), `locate.test.ts` and
  `load.test.ts` (core); named in `node-only.test.ts`, shell `build.test.ts` and `vite.config.ts`'s `external`,
  `tests/scripts/select-browser-tests.test.ts` (lines 130, 133, 265), `features.md` (line 152) and the `this-repo`
  skill (line 20) (search).
- Core `game/systems.ts` `Systems`: read by `runGroup` and every game's `systems`; a new optional key changes no caller.
  The tools' `systems` check reads the groups' names (`check/systems.ts`): it learns `reload`.
- Shell `start/start.ts` `startGame`: its return gains a member; its callers are every game's `main.ts`, the test
  game's and the starter's (search), which read `events` only.
- Shell `play/session.ts` `newGame`, `load`, `nextEpisode`: called by `navigate.ts` and `start.ts` (search); tests
  `session.test.ts`; journeys `saves`, `episodes`, `shell`, `back`, `old-save`.
- Shell `loading/` (`createLoading`, `Loading.svelte`): read by `start.ts` (search); journeys `loading` and `page`.
- Shell `src/vite.ts` `automata`: used by the test game's and the starter's `vite.config.ts` and every example's
  (search). Its new watch has `apply: 'serve'`, so `vite build` of each is unchanged.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts`.
  `playwright.config.ts`: `preload`, `loading-tip` and `episode-files` join the `tablet` and `computer` lists,
  `live-content` is a project of its own on `computer`, with a `webServer` for Vite's dev server that starts only
  when that project runs (plan audit N6). Its readers:
  `scripts/select-browser-tests.ts` and `tests/scripts/select-browser-tests.test.ts`.
- The starter template changes (a kind file and its line): its readers are run (`scripts/check-line-budgets.ts`,
  `packages/tools/tests/lib/tools.ts` `templateGame`, the tools' `newcomer` journey, `automata check`).
- Journeys reached: every journey that loads the test game (the loader changes), and in particular `page`, `loading`,
  `episodes`, `saves`, `old-save`, `shell`, `back`. Screens reached: the loading screen, the card (new), the menu (no
  change seen).
- Outside this repo: every example's own kinds and packages (S9-2).

## Global constraints

- Owner rules: full words in names (`loadEpisode`, `episodeLoaded`, `replaceContent`); a `2D` or `3D` ending only for a
  thing with both forms (nothing here has one); config in `config/`, content in `content/` (a kind's schema in
  `content/kinds/`), `screens/` only for screens; examples use Koota and the store, with the top bar and "Click to
  try"; a mockup before any new screen (D1); no caption unless truly needed; every pull request carries its playable
  preview link; touch first: the card and the example's pane are built and shot on the small phone first; plain words
  a drunk grandma could use (criterion 2 is this rule made a test); a browser test taps a key (down and up) and never
  holds one across frames on a screen (`REVIEW.md`); a new or changed check names the change that turned it red
  (`REVIEW.md`); a shell screen is measured in the 212 px box too (`REVIEW.md`).
- KISS, DRY, YAGNI, SOLID and separation of concerns (owner, 2026-12-09 05:17 and 05:50 to 05:52 UTC; planners and
  reviewers name the one a change follows or breaks). Here: **DRY**: one pipe for a file (`checkFile`) behind the
  load, the episode read and the live change; one table of words for every mistake; one loader for the start, the
  episodes and the menu's reads; one `startPlay` behind New game, Continue and the guess; Zod's own `fromJSONSchema`,
  not a checker of our own; **KISS**: a kind is a file; a live change is "check, swap, run `reload` once"; the guess is
  one `if`; **YAGNI**: no live screens, no editor, no keywords past the list, no TOML (D2), no unloading, no sign while
  preparing; **separation of concerns and SOLID**: what a file is (core, pure, in Node) is apart from how a change
  arrives (the plugin, the example's pane) and how a mistake is shown (the card, `automata check`, the pane); the shell
  depends on the port, not on Vite; the menu does not know how a pick is prepared.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why, never forced in:
  - **Architecture:** **pipes and filters** (read, parse, first lines, shape, keep); **ports and adapters**
    (`changeContent`, filled by the plugin's script and the example's pane); **layered** (the shell's parts; `live`
    and `preload` below the screens and `play`); **validation at the boundary** (every file checked where it comes in,
    at load, at a change, at `automata check`).
  - **Design:** **Registry** (the kinds, the framework's and the game's, per game); **Factory Method**
    (`z.fromJSONSchema` makes a checker from a schema file); **Observer** (the `reload` group hears a change; the card
    hears the plugin); **Prototype** (the new game made once on the menu and handed over); **Service Locator** (one
    loader for every read).
  - **Game** (gameprogrammingpatterns.com): **Type Object** (a kind of file, and a level, is data, not a class);
    **Update Method** is as it was, with `reload` beside `start`. **Data Locality** is named for step 9 in the
    back-on-track spec and is dropped here: content is read once and looked up by id, never walked each frame, so how
    it sits in memory changes nothing a player sees.
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted test step is named, with why, in the pull request.

## Files, S9-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/core/src/features/content/manifest.ts` | a | `kinds` on the manifest; `episode` on a content entry | 4 |
| `packages/core/src/features/content/kinds.ts`, `input/controls.ts` | a | core's own kinds as a plain list (`defineKind` and the `schemas` map go, after S9-1b's first commit); the caller's kinds taken by `loadGame`; a game's kinds read from their files with `z.fromJSONSchema`, the keywords checked, kept per context | 40 |
| `packages/core/src/features/content/say.ts` (new), `problems.ts` | a | criterion 2's table; `fromZod` gone | 90, less 15 |
| `packages/core/src/features/content/load.ts` | a | `checkFile`; the kinds read first; `later`; `loadEpisode`, `episodeLoaded`; `replaceContent`, `takeReloaded`; the `.toml` branch out | 60 |
| `packages/core/src/features/content/toml.ts` | a | deleted (D2) | less 48 |
| `packages/core/src/features/game/systems.ts`, `game/game.ts`, `context/context.ts` | a | the `reload` group; `runReload`; the per-game kinds, reloaded ids and episodes read | 16 |
| `packages/core/src/index.ts`, `package.json`, `README.md`, `pnpm-lock.yaml` | a | the exports; smol-toml out; a section on kinds, words, live changes and episodes | 6, words |
| `packages/tools/src/features/check/shell.ts` (new), `layout.ts`, `systems.ts`, `words.ts`, `packages/tools/src/features/commands/check.ts`, `commands/content.ts` | a | `findShell` and the shell's kinds read (I1); the kind folder; `reload` known; the tip words; a kind with no shape named; `content` reads the kinds without the game's code | 30 |
| the starter's `public/automata.json`, `public/content/kinds/level.json` (new) | a | its level's shape | data |
| the test game's `public/automata.json`, `public/content/kinds/level.json` (new) | a | `kinds`, and `episode` on `level` and `level-2` | data |
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | b | `loading`, `live`, `preload` and the layer list | 10 |
| `packages/shell/src/features/live/live.ts`, `client.ts`, `MistakeCard.svelte`, `words.ts`, `plugin.ts` (new), `src/live.ts` (new), `src/vite.ts` | b | the port's shell side (in `index.js`); the dev script's listener, the card and its words (only in `live.js`); the watch | 180 |
| `packages/shell/src/kinds.ts` (new), `formats/formats.ts`, `package.json` `exports` | b | `shellKinds`, the Node-safe `kinds` entry; `defineShellKinds` gone | 6 |
| `packages/shell/src/features/loading/loading.ts`, `Loading.svelte` | b | the tip | 18 |
| `packages/shell/src/features/formats/formats.ts` | b | `loadingTips` on the page | 3 |
| `packages/shell/src/features/start/page.ts`, `start/start.ts`, `make-host/make-host.ts` | b | `later: true` and the kinds handed on; the port given back and put on `__automata`; the box marked; the tip handed to the loading screen | 14 |
| `packages/shell/vite.config.ts`, `tests/build.test.ts` | b | the `kinds` and `live` entries; smol-toml out; `kinds.js` imports no Svelte; nothing of `live.js` in a game's build | 2 |
| the test game's `public/config/page.json` (new, listed) | a | `loadingTips` | data |
| the test game's `messages/` | b | the two tips' words | data |
| `playwright.config.ts` | b | the lists under "Reaches"; `live-content`'s dev server | 8 |
| `packages/shell/src/features/preload/guess.ts`, `prepare.ts` (new) | c | criteria 12 to 14 | 60 |
| `packages/shell/src/features/play/session.ts` | c | `startPlay`; the ready pick; the reload run; the round dropped | 15 |
| `packages/shell/src/features/navigate/navigate.ts`, `next-episode/next-episode.ts` | c | the episode read before each start | 12 |
| `packages/shell/src/features/start/start.ts`, `make-host/make-host.ts` | c | the loader shared; the preload begun on the menu's first frame | 10 |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

The four languages beyond English and Spanish are a machine's words, as step 7's and 8's are. The card's three words
are not in the shell's message files, which are compiled into every game: they sit in `live/words.ts`, in six
languages, and reach the page only through `live.js` (criterion 8). No word is added to `packages/shell/messages/`, and the fonts' cut is not made again for them: a
letter outside the cut in the dev-only card falls back to the page's next font.

| Use | Name | English | Spanish |
|---|---|---|---|
| The card's title | `fileHasMistake` | A file has a mistake | Un archivo tiene un error |
| The card's place line | `fileAndLine` | {file}, line {line} | {file}, línea {line} |
| The card's last line | `keepsLastGoodFile` | The game keeps the last good file. | El juego sigue con el último archivo bueno. |

The card's cross is named "Close" from the same `live/words.ts` (a fourth word, `close`). The loading screen's word stays `loading`. The test game's
own words gain two tips (`tipEdges` "Stars near the edges are worth the trip.", `tipPause` "You can pause any time.")
in its two languages. No other shell message changes. The example's own words, in its six languages: its name "Change it live", "Stars", its goal
line, the drop-down's name "Pick a file", the four file names, "All good.", "The game is using this now.", "Line
{line}:" and "The game keeps the last good file." (its own copy: the example does not reach into the shell's words).

## Review focus

- The state, its hash, a save and a `Play` are byte for byte what they were for a game that makes no change: kinds,
  words, episodes read later and a ready pick are all outside the state.
- One pipe reads a file, wherever it comes from; one table writes a mistake; no Zod word reaches a person.
- A change that fails changes nothing; a change that passes runs `reload` once, never inside a step, and drops the
  kept round.
- The plugin's script and the card are absent from a built game.
- A guessed pick that went stale is never handed over; pressing the other button works as today.
- An episode's files are read once, whichever of the menu, a press or the next episode asks first.
- The card does not cover the HUD's chip or the pause button and is whole in the 212 px box.
- The parts table and the layer list agree; `live` and `preload` import nothing above them.
- The `tablet` (WebKit) runs of `preload.spec.ts`, `loading-tip.spec.ts` and `episode-files.spec.ts` are named in the
  pull request.

## Plan, S9-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S9-1.1 The count (a and b).** On the slice branch, after #193: `bun scripts/check-line-budgets.ts`, compared
  with "The shell's parts" and core's line; a part with less room than the table needs is split into smaller parts
  with their own budgets, named in the pull request, with no card (the owner's rule of 2026-12-09 14:23 UTC).
- [ ] **S9-1.2 Kinds and words (a).** Unit tests first, failing: `kinds.test.ts` (criterion 1), `say.test.ts` with its
  twelve broken fixtures and the banned words (criterion 2), the `.toml` path case (criterion 3). First commit: `loadGame`'s `kinds` option (so S9-1b's
  first commit can hand the shell's kinds). Then `manifest.ts`, `kinds.ts`, `say.ts`, `checkFile` in `load.ts`, TOML out with its every named reader, the tests of today moved to the
  new words (each named). The starter's and the test game's level kinds, so `automata check` passes on both.
- [ ] **S9-1.3 Live changes and episodes in core; the tools (a).** Unit tests first for criteria 4 and 5. Then
  `replaceContent`, `takeReloaded`, the `reload` group and `runReload`, `later`, `loadEpisode`, `episodeLoaded`, the
  test game's `episode` lines; once S9-1b's `kinds` entry is merged in, `defineKind` and `schemas` out and `controls`
  into core's list. Then the tools' cases for criterion 6 (with its two framework-kind cases) and criterion 10's word check, `layout.ts`, `systems.ts`, `words.ts`,
  `check.ts`, `content.ts`; the test game's page file with `loadingTips`; the READMEs. `node-only.test.ts`, `newcomer` and every core and tools test pass.
- [ ] **S9-1.4 The port, the watch and the card (b).** The journey `live-content.spec.ts` first, failing, with its own
  dev server in `playwright.config.ts`. Unit tests for `plugin.ts` with a stand-in server and for `live.ts`. First commit: the
  `kinds` entry (`src/kinds.ts`, `shellKinds`, the entry and export, `page.ts` handing the kinds; `page.test.ts`).
  Then the parts and the layer list with the import-graph case, `live/`, the `live` entry, `vite.ts`, the port given
  back by `startGame` and put on `__automata`, the box's mark, the card (small phone first, then the 212 px box) with
  its words in `live/words.ts`, the build test's new cases and smol-toml out of `vite.config.ts` and `build.test.ts`.
- [ ] **S9-1.5 The tip (b).** The journey `loading-tip.spec.ts` first, failing. Unit tests for the pick and for "no
  wait". Then `loading/` moved into its own part, the tip, `loadingTips` in `formats.ts`, the test game's two tip
  words, `later: true` in `page.ts`. (The test game's page file and `automata check`'s reading of the tip words are
  S9-1a's, in S9-1.3.)
- [ ] **S9-1.6 The outer journeys, failing (c).** New `episode-files.spec.ts` and `preload.spec.ts` with their
  feature-map rows: criteria 11, 13 and 14 and the edge cases (a slow read, a failed read, a failed menu read, the
  other button). Confirm each case fails because the part is not there.
- [ ] **S9-1.7 Episodes and the guess (c).** Unit tests first for `guess.ts`, `prepare.ts` and the session's new cases
  (criteria 7, 11, 12, 13). Then `startPlay`, the reload run and the kept round dropped (criterion 7), the episode read
  before each start, the ready pick made on the menu's first frame and dropped when stale, the menu's episode reads.
  Both journeys pass.
- [ ] **S9-1.8 Finish (c).** Every new journey passes on the device matrix; every journey of the shell and the tools'
  `newcomer` journey pass; `verify` drives the test game's menu with and without a save, New game and Continue, the
  starter under `npm run dev` with a good and a bad level saved, and the loading screen on a slowed network; shots of
  the card and the loading screen at the three sizes and in the 212 px box for the screens page, old beside new;
  criterion 15's measures; criterion 13's four numbers; lint, typecheck, unit tests, budgets; the pull request body
  rewritten after the last fix (Lane, Acceptance criteria, Reaches with every part's readers, patterns and principles,
  changed test steps, the `tablet` WebKit runs named); the review.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- A kind's shape is plain JSON Schema, not a new format of ours: a person or an agent can write it from any guide, and
  Zod reads it with no new dependency. Only the keywords of criterion 1 are read; more can be added when a game needs
  one.
- Kind files sit in `content/kinds/`: they say what content is, so they go with it, under its own folder so they are
  never taken for a level.
- `automata check` names a game's own kind with no shape as a mistake, because "checked by `automata check`" is the
  owner's ask; the fix says where to write it and how to start.
- Mistakes are in English everywhere, as `automata check`'s are today: they are read by the person making a game. The
  example's pane shows them as they are, beside its own words in the visitor's language.
- Only files of a game's own kinds (or of no kind's shape) change live; the framework's own files load the page again,
  because the shell builds its screens from them once at the start, and doing that live is a much bigger change than
  a reload that takes a second.
- A live change drops the round kept for "Watch the replay", since the round could not play back the same; the saves
  are left alone, since a save holds the state, not the files.
- `reload` is its own group, not a re-run of `start`, so a game keeps what is in play (where the player is, what they
  caught) and chooses what a change does; a game with no `reload` group sees the new values wherever it reads
  `content(id)` and nothing else happens.
- Files are grouped by episode only (the owner's word "by level or episode" in row 9-p; a game in levels lists each
  level as an episode or reads them all at start, as today).
- The first episode's files are read on the menu by the guess (criterion 14), so a game in episodes never waits more
  than today for New game.
- The tip is picked with `Math.random`, not the game's seeded random: it is not the game and not in the state.
- The menu's guess makes a new game's state ahead with the seed the press will use, so the game played is the same
  one a fresh press would have made.

## Self-review

- Every queue row is covered: 9 (criteria 1 to 11, 15 to 17), 9-t (10), 9-p (12 to 14, part c moved to row 12-p), and
  the slice end (18).
- Every decision has its home: D1 the mockup and the boards named in criteria 9, 10 and 16; D2 criterion 3, with what
  the other answer changes written beside it.
- Every criterion names a check a program can run; 9, 10 and 16 also give the reviewer pictures; 18 names files.
- No part owns a file another owns; where a file changes hands (`start.ts` and `make-host.ts`) the order is fixed;
  `features.md` is added to in three different sections; the three repos do not share a file.
- The edge cases each have a test, named under "Edge cases".
- The lessons whose trigger this work matches are carried: every open choice asked as soon as it was named, with one
  spec pull request and one audit round (D2 was answered before the audit); parts by the files they own on one
  branch; the 640 by 360 page with a 212 px box; keys tapped, not held; a new check names what turned it red; a
  changed template's readers listed and run; a critic of a shell screen drives a real example; the example's pin read
  against npm's `preview` tag; the coordinator starts the critics when a part reports; the owning builder rewrites the
  body after the last fix; `main`'s new rules read again once step 8 is merged; the owner's 14:03 UTC
  speed rules (2 critique rounds a piece; the build beside step 8's wrap-up) and 14:23 UTC rule (split, never ask for a
  budget).
- The principles are named where they bite (Global constraints), with the patterns of all three kinds.
- Open: nothing; D2 was answered 2026-12-09 20:16 UTC. Three risks are named where they bite: `z.fromJSONSchema` is new in Zod 4 and its
  exact handling of each keyword is tried first in S9-1.2's cases (a keyword it reads wrongly is dropped from the list
  with a line in the pull request, not worked around); `start` has the least room of any part (S9-1.1 counts first and splits it if needed);
  and the live journey needs Vite's dev server inside Playwright, which S9-1b sets up first in S9-1.4.
