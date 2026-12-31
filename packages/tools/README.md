# @automataframework/tools

The `automata` command: `automata check` looks for mistakes in a game and says how to fix each one, and `automata
link` puts the game on a link anyone can open. Formats may change.

Run `npx automata dev` in the game folder for a local preview. On the same Wi-Fi network, run
`npx automata dev --lan` and scan the terminal code. Use `--host <ip>` to pick another adapter.
For WebGPU or gamepads on mobile, install cloudflared and run `npx automata dev --tunnel` for HTTPS.
Keep the code and links private. Anyone with the link can read the game source. Content writes on shared
previews require `--allow-writes`. Press `q` to repeat the code, `o` to open the local game, `r` to reload all
pages or `t` to toggle the tunnel. After a toggle, scan the new code on each other device.

`automata check` checks every content file against its kind: the framework's own, read from the shell beside the game,
and the game's own, written as JSON Schema files in `public/content/kinds/` and listed under `"kinds"` in
`public/automata.json`. A kind of file with no shape written down is named. `automata content` lists each file with
its shape, read from those files, without running the game's code.

To make a menu click offline, run these commands in a game that loads the world builder.
The first preset word in the subject selects impact, step, whoosh, click or hum. The default is click.
Reuse the same seed and brief to reproduce the WAV.
By default, the local adapters record `proprietary` in the asset provenance. To record another license,
set `adapters.synth.license` or `adapters.soundfont.license` in your user `adapters.json`.
Relative `adapters.soundfont.soundFont` paths start at the game folder.

```sh
npx automata asset brief interface menu --subject "soft click" --seconds 0.25
npx automata asset generate menu --adapter synth --seed 123 --skip-stock
```

After building a 2D game, run `npx automata shot --pipelines` to save a screenshot and record the pipelines the
stage built. The command writes `public/config/pipelines.json` and lists it in `public/automata.json`. Rebuild to
include it in exports. The loading bar advances as the stage prepares each pipeline. Old shader names are skipped,
and a missing file still lets the game start.

Every content file has one standard form, with its fields in a fixed order and its defaults left out, so a changed value
is a changed line. `automata check` reports a file in another form with the first line that differs. Run
`automata check --write` to save every file in the standard form and the newest format. It also gives each file a `uid`,
its lasting name, and leaves files under `public/built/` to the command that made them. Commit the changed files. A
second run changes nothing. A file with a mistake stays as it is until you fix it.

Run `automata content` to inspect the fields of a [sound](../../docs/examples/sound.json).
With `@automataframework/3d` installed, the command also describes [props](../../docs/examples/prop3D.json)
and [blueprints](../../docs/examples/blueprint3D.json). Run `automata check --write` to upgrade a listed
blueprint that has no format or kind. A second run leaves the file unchanged.

To start a sector plan with `@automataframework/world-builder` installed, run `npx automata create sectors3D town`.
Review the suggested `--values`, replace the example materials with yours and run the suggested command.
For translator notes, use `npx automata create messageNotes notes --values '{"texts":{}}'`.

### Follow local edits

The starters pass `liveContent` to the shell's Vite plugin. In a standalone tool, open one port per
project and share it among editors. Close the port to stop watching the folder.

```ts
import { liveContent } from '@automataframework/tools'

const port = await liveContent()
const { revision, files } = await port.open('game')
console.log(revision, files.get('content/yard.json'))
await port.close()
```

Browser tools can pass a `FolderFiles` implementation and the game's kinds to `folderSync` from
`@automataframework/tools/sync`. In tests, `memoryFolder().stopAfter(n)` interrupts the folder after
its next `n` writes or removals. Reopen that same folder to finish a committed save or discard a
staged one. The journal and local history live under `.automata/`.

### Find references and rename an id

Run `npx automata check --graph` to see the ids, references and code mentions as JSON. In MCP use
`check_game` with `{"graph": true}`. For example, try this in the starter game.

```sh
npx automata rename screen menu home
npx automata check
```

This updates the menu screen, its filename, the flow and the manifest together. The MCP tool is
`rename_content` with `kind`, `from` and `to`. If the command lists lines of code, review those lines and run it
again with `--code-reviewed` (`codeReviewed: true` in MCP). It leaves source files alone. If saves hold the id,
raise the game version and add a step that converts old saves.

Run `npx automata check --write` to record the byte count and SHA-256 digest of each asset.
After an intentional change at the same path, review the change and run it again to accept the new bytes.
For a missing path the command searches `public/` for a unique digest match. It updates only the path
and keeps the settings under the same id. If you also edited the file, `asset-missing` lists the closest
names. Correct the path yourself before accepting the changed bytes.

After a move or rename by hand, run `npx automata check` to see the affected files without changing them.
For example, if you move `public/screens/menu.json` to `public/screens/main.json`, keep its id and uid.
When exactly one unlisted file matches the uid and kind, `npx automata check --write` updates the path in
the manifest. If you change the id instead, the command updates the references and checks for id conflicts.
It also restores a changed uid, fills in missing ones and gives a copy its own identity. When both copies have
rows, the earlier key keeps the original identity and references. For an unmatched row, restore the file or
correct its path. The MCP result includes the undo ops for the repair. `automata link` stops before sign-in
if two files share a uid.

### Edit fields

`automata edit` changes a few fields by naming them, and writes the same bytes as an edit by hand and `--write`. Give it
the ops from [Editing content](../core/README.md#editing-content) as JSON, or the name of a file that holds them:

```sh
npx automata edit --ops '[{ "op": "set", "file": "content/yard.json", "path": ["speed"], "from": 1, "to": 2 }]'
```

All of them are made, or none. The MCP tool is `edit_content`, and its answer holds the ops that undo the edit. Add
`--hold` to wait for a person: the edit is then kept in `.automata/held/`, and no file of the game changes. Edits held
with one `--group` name go together. `automata edit` lists what is held, `--accept <name>` makes it, and
`--revert <name>` forgets it. The dev server and `automata check` do not read `.automata/`, and Git ignores it in a new
game. For an older game, add `.automata/` to its `.gitignore`.

A baked 3D room remembers the exact bytes of its plan. After `--write` changes a `sectors3D` file, run
`automata environment build` again.

For a flow state that shows the `new-game-plus` screen, `automata check` reports a missing
`new-game-plus` destination. Add the event to the state's `on` map with the state that plays.

For rules, `automata check` checks rumble strength (0 to 1) and duration (1 to 1000 milliseconds).
It reports a rule whose trigger is neither a built-in event, an event with an observer, a trigger from an extension, nor a name in the game's code.

It also checks that the `player` path in `defineGame` leads to a thing with a place. When traits use `requires`,
run `automata check --fix` to record them in `required-traits.json` and commit that file. If a trait later
requires more, `automata check` asks for a `world` step in `versions` so that older saves still load.
It checks action names and parameters under the reserved prefixes `life.`, `levels.`, `goals.`,
`signs.`, `paths.`, `brains.`, `items.`, `equipment.`, `skills.`, `shop.`, `recipes.`, `stats.` and `map.`.
It checks destination doors, goal ids and sign messages
against the game's files. It also checks each stat's source, item and achievement ids, map places
against the paths grid or graph, and travel destinations against the doors in the named level.
Choose another prefix for custom actions that only your game knows. The checker warns when a rule
writes a fact under `equip.`, `stat.`, `skill.`, `shop.`, `achievement.` or `map.`.

List `items`, `skills`, `shop` and `recipes` files under `content`. The checker verifies item kinds, slots,
whole-number stat bonuses, message keys and image ids. It checks skill costs, the points item, missing
prerequisites, cycles and shared cells. A shop's currency and goods and a recipe's ingredients and
output must appear in the named items file. List each ingredient once. Stacks, costs, prices, stock
and counts must be positive whole numbers.

The checker also verifies action targets. A purchase must name an item the shop sells. A crafting action
must name a recipe in the selected file. Use a slot name for `equipment.unequip` and a number from 0 to 7
for `map.unpin`.

List each `places` file under `content`. Include `doors`, `checkpoints` and `signs`, using empty
arrays where needed. The checker flags repeated ids across all three lists, missing positions,
unknown destination levels or arrival doors and missing sign messages. Each problem names
the file, line and a fix.

List `goals` and `brain` files under `content`. Both kinds belong to Core. In a `goals` file,
`automata check` checks message keys, unique ids, references in `needs`, `needsAny` and `closes`,
and the limit of one final goal. For a dependency cycle it points to the reference that completes the loop.
Two goals may close each other. In a `brain` file, the command checks want ids, schedule hours
(0 to 23, each at most once), rule conditions and the limit of eight nodes along each tree branch.

List each `paths` file under `content`. Use either a grid with equal row lengths or a graph with named edge ends.
`automata check` checks the 4096-place limit, unique ids, open cells for named places, blocker cells,
edge costs and references. A rule's `paths.block` action needs a listed blocker id and a boolean `closed`.
A brain's `walk-to` action needs a `place` id from a listed grid or graph. Each problem names the file,
the line and a fix.

For local multiplayer, `automata check` verifies the player limits and both exits from Join. It checks each
player colour on the page and on buttons. A partial colour or mark list names the players who use shell defaults.
Omit a list to use all its defaults.

Start with the automata-core skill. Run `npm run docs -- --action search --query lighting` or ask MCP
`search_docs` with `{"action":"search","query":"lighting"}`. Read a result with
`{"action":"read","path":"guides/light-and-depth.md"}`. Both use the installed documentation offline.

When either skills folder is present, `automata check` checks both against the installed tools.
Run `npm run check -- --fix` in a game to restore them. In the framework repository, edit only root
`skills/` and run `node scripts/sync-skills.ts` after changing skills, guides, the cheatsheet or API pages.

## Optional 3D commands

Run `npx automata --help` in the game folder. For example, when the game has
`@automataframework/world-builder` with the environment builder, `npx automata environment build yard`
and the MCP tool `environment_build` with `{ "id": "yard" }` build the same plan.

Use these commands in a game with the corresponding package installed.

- [Prepare a texture](../world-builder/README.md#prepare-a-picture) with `automata asset prepare`. Add
  `--palette resurrect64` or `--palette intake/ink.json` for a palette copy of an albedo texture.
  A `make-art` brief or a `.art.json` mark can use `"palette": "ink.json"` for a local
  [palette file](../../docs/examples/palette.json) beside it. A list of `#rrggbb` colours and
  `"resurrect64"` also work. `automata check` and `automata asset prepare` check the marked PNG
  against those colours. They also accept a listed palette id such as `"ink"` in a mark.
  For standalone `make-art clean`, give the local JSON path or the colours. Cleanup keeps the file name.
  For a sector plan with `palette`, run `automata environment build yard` to regenerate the materials.
  `automata environment light yard` rebakes light using the profile in the built manifest.
- Run `automata validate-template <id>` with `@automataframework/characters` installed. It reports the
  [template](../characters/README.md#choose-a-base-figure)'s measured height, face landmarks and triangle
  count, or identifies the field, joint or binding to fix. The `layerLeaks` list describes any exposed
  layers in the test outfit. Findings are advisory. MCP `validate_template` returns the same report.
  `automata check` also checks listed templates.
- [Check an outfit](../characters/README.md#author-a-figure) with `automata figure check keeper`.
  Run `automata figure author keeper` to write the mesh and figure, `automata figure pose keeper`
  to sample a walk and wave, and `automata bake keeper-figure` for the splat surface.
- Run `automata check` after editing `look3D` in the manifest. List each required look package in the
  game's dependencies and [pass its adapter to the stage](../3d/README.md#switch-presets).

`await loadCommands(cwd)` returns the built-in commands followed by the game's packs.
The build package exports `commands` from its main entry and `@automataframework/characters`
exports it from `./author`. Each entry is a list of commands with a name, tool name, summary,
input schema and run function. The command line accepts non-boolean inputs in schema order or
by flag. A pack can request a page with `await io.browser()` when available and must close it
in a `finally` block. Listing commands starts no browser.

## Checking extensions

Install `@automataframework/extensions` beside the game and list the names in
`public/automata.json`, for example `"extensions": ["items", "trade"]`.
`automata check` reads the catalog, checks dependencies and reports the file
and line for unlisted kinds, actions, HUD items and Select tabs. It also checks
references and translations. `automata content` includes the selected schemas.
Games that list no extensions can run without the package.

### Local and installed modules

Put `extension.json` in `extensions/<id>/`. Run `automata check --write` to assign
a uid and generate `extensions/index.ts`. A minimal manifest looks like this.

```json
{
  "kind": "extension",
  "format": 1,
  "id": "score",
  "label": "Score",
  "version": "1.0.0",
  "framework": "*",
  "files": { "module": "index.ts" },
  "offers": { "state": ["score:run"] }
}
```

Default-export a Module from `files.module` and an optional ToolModule from
`files.tools`. Check compares `offers` and `flags` with their registrations.
Dev, check and export run extension build steps before project steps. They
choose the first id alphabetically whose `needs` have all run.

Use `"!score"` in the project's `extensions` list to disable a local module.
For an installed package, list its package name and set `automata.extension`
in its package.json to `"extension.json"`.

Set `"extensionTargets": { "web": { "score": "strip" } }` in the project or
`"targets": { "web": "strip" }` in the extension. A refusal (`"refuse"`) in
either file blocks export. Stripping removes the module, its kinds, content
and assets. Keep extension assets under `public/assets/extensions/<id>/`.
A game asset outside that folder stays in the build if retained content uses it.
Remove references to stripped assets, stores and shaders before exporting.
Web and itch.io report the same source hash even when they ship different files.

Give every action a label. Wrap each parameter in `field`, for example
`size: field(z.number(), { label: 'Size', unit: 'pixel' })`. For a number
without a unit, give a reason such as `unitless: 'One means full strength'`.

### Press an inspector button

Add these entries to the score manifest above. This button moves the starter's coin.

```json
{
  "inspectorActions": [{
    "on": "scene2D", "id": "move", "label": "Move coin",
    "set": [{ "path": ["objects", { "id": "coin" }, "position2D", "x"], "to": 180 }]
  }],
  "monitors": [{ "id": "score:coins", "label": "Coins", "type": "graph", "unit": "count" }]
}
```

Run `automata press content/yard.json '[]' move`. The MCP tool `press_action` takes
`{ "key": "content/yard.json", "path": [], "action": "move" }`. Pass the returned `undo` array
as JSON to `automata edit --ops` to reverse the transaction.

Use `[]` for a whole file or the path to a component for a component button. A field's own
`x-automata.actions` uses the field path, with each change relative to its parent. For a tool button,
replace `set` with `tool` naming an installed CLI command. It receives `key`, `path` and any extra
`params`. Use `automata --help` to list commands and `automata check` to find mistakes.

List each graph or table once with an id of the form `<extension-id>:<name>`.
Import the generated modules and include `developModule()` in development. Call
`monitor(simulation, 'score:coins', count)` in a system. Remote lists the channel in
`plan.order` and sends samples to subscribers of `develop.monitors`. Channels declared in
`developModule({ monitors })` come first, followed by enabled extensions in module order.

## Adding a language

The framework speaks six languages: English (`en`), Spanish (`es`), Portuguese (`pt`), Japanese (`ja`), Chinese in
simplified letters (`zh`) and Korean (`ko`). To add one to a game:

1. List it in `public/automata.json`: `"languages": ["en", "ja"]`.
2. Add `messages/<language>.json` with the game's own words in it, the same names as `messages/en.json`:
   `messages/ja.json` holds `{ "howToPlay": "白い四角を黄色い四角まで、3回動かそう。" }`.

Then run `automata check`. It names a words file that is missing, and a word missing from one. The menus' words and
the letters (Noto Sans) come with the framework, so nothing else is needed.

To help a translator, add `messages/notes.json`, or `messages/<area>/notes.json` with the id `<area>/notes`:

```json
{
  "format": 1,
  "id": "notes",
  "kind": "messageNotes",
  "texts": {
    "open": { "context": "Open, as a verb, on a door" },
    "coins": { "plurals": "count" }
  }
}
```

No player sees these notes. `automata check` names a note for a text that no language has, and a text with a note
in two files. `notes` cannot be a language.

## Settings by tag

`overrides` in `public/automata.json` [replaces settings while a tag holds](../core/README.md). `automata check` names a
setting a tag cannot replace. It suggests the closest known tags for a misspelling. It knows the built-in tags, each
registered target and its tags, and the tags in [`public/config/export.json`](../../docs/examples/export.json).

## Find or generate an asset

With the world-builder pack installed, search ambientCG and Poly Haven for CC0 textures without an API key.
Poly Haven also supplies panoramas and models.
Register other sources in a tool module's `adapters` list in `automata.config.ts`. Run `automata asset adapters` to check setup.

1. Run `automata asset brief albedo oak --subject "dry oak"` and `automata asset fetch oak`.
2. Run `automata asset fetch oak --pick ambientcg:<id>` or `automata asset fetch oak --pick polyhaven:<id>`
   with the id from the search. To fetch a full material, brief `normal`, `orm` and `height` under `oak` before
   fetching. The command records the licence in `SOURCE.md` and prepares each map.
3. To generate instead, run `automata asset generate oak --estimate`. Both `--estimate` and `--dry-run` work offline.
   Set `budgetUsd` in your user adapters.json and pass `--confirm <dollars>` only for an approved expense.
   Generation stops if a free match exists or the search fails. Use `--skip-stock` to opt out of the search.
4. Supply dated permission with `--clearance` to prepare a generated file. Otherwise it stays in intake.
   Repeat the same request to resume a task or reuse verified files. Use `--again` for a fresh request.

A 2D game can use `sprite`, `icon` and `tileset` without a pack. List an image id and PNG path in
`public/automata.json`, then run `automata asset brief sprite hero --subject "running fox" --width 32 --height 32 --cell 1 --frames 4`.
Width and height describe each frame. The cell is the width of one drawn pixel. The default adapter uses
`PIXELLAB_API_KEY` and requests one horizontal strip. Run `automata asset generate hero --estimate` first.
With clearance, generation copies the PNG from `intake/sprites/` to the listed path, marks the first
preparation as `ai` and runs `check`. The source record goes in `SOURCE.provenance.json`.

For a sign, run `automata asset brief sign oak --subject "oak tree"` and then
`automata asset generate oak --estimate`. The default image adapter uses `OPENAI_API_KEY`.
Add `--adapter gemini-imagen` to use `GEMINI_API_KEY` instead. Image estimates cover the output image.
Input and thinking tokens can cost extra. A `perCallUsd` override of zero disables the local spending check
for that adapter. The provider can still charge for the request.

To estimate a vector sign offline, run
`automata asset generate oak.sign --adapter replicate --model recraft --estimate`.
A confirmed run saves `intake/vectors/oak.svg` and records provenance. SVG files skip preparation even with clearance.
Use `REPLICATE_API_TOKEN` for Replicate or `FAL_KEY` for fal. Both offer `flux` for PNG, `recraft` for SVG and
`hunyuan3d` for GLB. On fal, `trellis` takes a PNG with `--input`, `iris360` makes a panorama, and `sound` and
`music` return WAV files.

For a normal map, write a normal brief and run
`automata asset generate oak.normal --adapter fal --model patina --input intake/textures/oak.albedo.png --estimate`.
PATINA prices the requested maps by input size. An ORM map combines roughness and metalness with full visibility.
To select a custom model with `--model mine`, set `adapters.fal.models.mine` in the user file to an object such as
`{"fal":"owner/model","capability":"image","output":"png","priceUsd":0.05}`.
For Replicate, use `replicate` for both the adapter and the slug field.
By default, routers use the model price. Set `adapters.fal.perCallUsd` or `adapters.replicate.perCallUsd` in the user file
to override it for estimates, spending checks, local charges and provenance. Even a zero override requires a valid PNG
for PATINA and Trellis.

Keep keys in the environment, a gitignored .env.local or the user file at
`$XDG_CONFIG_HOME/automata/adapters.json` (default `~/.config/automata/adapters.json`, mode 600).
The project file `automata.adapters.json` holds preferences and limits. Keep raw files and task state in
`intake/` and keep `SOURCE.provenance.json` with the game's source records.

### Run a local asset adapter

Add the entries you need to your user file. Replace the example paths with absolute paths to your workflow and script.
Run `automata asset adapters` to check for missing settings and programs.

```json
{
  "format": 1,
  "adapters": {
    "comfyui": { "baseUrl": "http://127.0.0.1:8188", "workflow": "/path/to/workflow.json" },
    "blender": { "program": "blender", "script": "/path/to/convert.py" },
    "local-speech": { "command": ["speak", "--output", "{outputFolder}/voice.wav"] }
  }
}
```

- Run `automata asset generate oak --adapter comfyui --skip-stock` for an image or material brief.
  Export the workflow in API format. Use `{prompt}` and `{seed}` in string values. A standalone `"{seed}"` becomes a number.
  Use one output node per map. Name the node or file after its class, such as `normal`. Unmatched maps take the first
  image from each remaining node in sorted node order. A remote server requires `"allowRemote": true` in the same entry.
- For a model brief, use `--adapter blender --input source.obj --remesh 800 --skip-stock`. The script receives the
  input path, output GLB path and triangle count after `--`. Omit `--remesh` to use the brief's triangle budget.
- For a voice brief, use `--adapter local-speech --skip-stock`. The command reads the exact subject from standard input.
  Write a WAV in the working directory or use `{outputFolder}` in an argument. If several WAV files exist, the first
  filename in sorted order wins.

Each program gets a temporary directory under `intake/.acquire/`. The runner removes it when the command finishes.
Local deliveries record `local` as the provider and `proprietary` as the licence. Set `license` in the user entry
to record a different SPDX identifier when it applies.

## Keep asset settings

List a sprite in `public/automata.json` and run `automata asset prepare hero.png` from the game folder.
The command cleans the PNG in place and creates `public/content/assets/hero.meta.json` once.
It records the first source digest and shares the asset's uid. To use a 16-colour palette limit, edit
the generated file's `pixelArt` field and run the command again.

```json
{ "pixelArt": { "origin": "hand", "maxColours": 16, "cell": 1 }, "budget": { "textureMegabytes": 2 } }
```

The check reads the actual pixels each time, including unmarked sprites, clips and tilemaps in a pixel-art
game and embedded textures drawn with nearest filtering. Use `automata asset prepare actor.glb` for a listed
model. If the coat uses nearest filtering and the other textures use bilinear filtering, the command cleans
only the coat. A `look3D` with `textureFilter` set to `nearest` or a model-wide `pixelArt` setting applies to
all textures. Set `images.coat.pixelArt` by image name or `images.0.pixelArt` by index. Use PNG for exact colours.

For a model from `intake/`, edit its settings before re-importing. Omit conflicting command options.
The importer preserves the file, reports unused and new names, and updates the source and output hashes
in the generated manifest. Review the initial `boneMap` against the skin. After moving a file by hand,
run `automata check --write`. It updates the path only when the digest identifies one file.

## Check asset budgets

In `public/config/export.json`, set limits on an enabled target, for example
`"itch": { "enabled": true, "limits": { "triangles": 4000, "gpuMegabytes": 8, "fileMegabytes": 2 } }`
inside `targets`. Run `automata check` for all enabled targets or `automata check --target itch` for one.
The lowest limit from the class, the asset's `budget` and the selected targets wins.
GPU bytes count geometry and decoded RGBA textures. One megabyte is 1,000,000 bytes.
Use `splats` for point count and `totalMegabytes` for the whole build. Export checks the selected target
before writing the package and checks final file sizes after bundling.

## Export a game

Run `automata export web` for a static site in `dist/web`, or `automata export itch` for `dist/itch/game.zip`.
Use `--out <folder>` for another destination. Choose an empty folder or one holding the identical build.
Use `--check` to validate without bundling. Build steps run before the check reads the game.
Fix stale paths with `automata check --write`. An export never repairs content.

The itch.io build applies `web`, then `itch`, then your tags in order. The last tag wins.
The device applies `touch` at startup. The exported manifest omits applied tags, `debug` and author files.
The [itch.io HTML5 limits](https://itch.io/docs/creators/html5) are 1,000 files, 500 MB total, 200 MB
per file and 240 characters per path. The command checks the uncompressed files before it packs them.
Use relative paths for assets and scripts. Links to external sites can use HTTPS.

Add `--publish` to run the public GitHub Pages flow of `automata link` for web. For itch.io, install butler on
your path and sign in first. Set `targets.itch.settings.destination` to `owner/game:channel` in the export file.
Keep credentials out of the game. Building needs Vite on a computer. A browser can pack a finished folder with
`packZip(files, folder)` from `@automataframework/tools/sync`.

For a custom target, add it to a module's `targets` in `automata.config.ts`. Its last tag must be its id.
The build reads from `project.folder` and writes to the temporary folder in `io.folder`. During packaging,
`io.folder` is the destination. Publishing receives the project folder and the finished package.

## Home Screen

If you set `orientations` or `fullscreen` in `public/automata.json`, add these two lines inside
`<head>` in `index.html`. This includes writing `"both"` or `"optional"` explicitly.

```html
<link rel="manifest" href="./manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
```

Create `public/manifest.webmanifest`. For a landscape game, use the following values.

```json
{ "display": "fullscreen", "orientation": "landscape" }
```

Use `"portrait"` for a portrait game and `"any"` when `orientations` is `"both"` or omitted.
Keep `"display": "fullscreen"` even when full screen is optional in the browser.
If you remove both settings, remove both tags and the web manifest too. The starter needs none of them.
Run `automata check` to see the file, line and fix for each missing, leftover or mismatched setting.

For a game in a subfolder, keep the relative link shown above. Vite also rewrites `/manifest.webmanifest`
using the configured `base` when the file is in `public`. Chrome can flag the Apple tag as deprecated.
Keep it for Safari and add `<meta name="mobile-web-app-capable" content="yes">` for Chrome.

## Checking translated HUD text

On a HUD text item with `"as": "words"`, list possible message names in `choices`.
For example, `"choices": ["buyBread", "goHome"]` lets `automata check` report missing
translations in each language listed in `automata.json`. Use `gaps` to map placeholders
to state paths. Both fields require `"as": "words"`.

Text icons can be `heart`, `star`, `circle` or `flag`. The icon replaces the visible label.
With `"icon": "flag"`, write an instruction starting with a verb, such as *Buy bread*.

## Checking HUD visibility

`automata check` checks each `show.when` condition and `show.on` event against built-in
names, the extensions in `automata.json` and the page's `hudNames`. It points to unknown
names and suggests a spelling. Use `low` on a bar or give a count its total with `of`.

With `talk` listed in `automata.json`, `automata check` checks dialogue cards, routes,
choice counts and references to messages and speakers. It also checks the target of
`talk.start` and the file and card named by `talk.open` in rules.

List `sequences`, `talk` and `paths` in `automata.json` to check sequence files. The checker
validates destinations, dialogue cards, message keys, skip restrictions and item grants.
It also reports missing extensions at custom actions inside dialogue lines, choices and sequence steps.

List `journal`, `tips` and `difficulty` as needed to check found things, tips and difficulty levels.
`automata check` checks Journal tab references, message keys and rule parameters. A tip naming a
control action needs that action in the controls file and `{button}` in its message.

### Open a test state

Copy the [first-turn example](../../docs/examples/testState.json) to `tests/states/first-turn.json`
beside the game's `public/` folder. Replace `roll` with a command the game handles. Run
`automata play --state first-turn` to see the state after that command, or add `--ticks 10`
to continue for ten more ticks. The command list uses zero-based input ticks for player zero.

A state can instead use `"from": { "play": "plays/trip.json", "tick": 35 }` or
`"from": { "save": "saves/old.json", "version": 1 }`. Paths start at the game folder.
For a version bump, keep a save from the previous version with an expectation such as
`"expect": { "phase": "boarding", "scene": "harbour" }`. Run `automata check` to migrate every
saved test state in memory and compare its phase, scene and hash when specified.
