---
name: use-the-tools
description: Use when checking a change, trying inputs, saving a play, taking a picture or sharing the game.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->
# Use the tools
Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

| Command | MCP tool | When to use it |
| --- | --- | --- |
| `npm run bake` | `bake_figures` | Make 3D splats. Use `npm run bake -- hero` for one figure. |
| `npm run map bake` | `map_bake` | Bake level geometry or navmeshes into static map files. |
| `npm run check` | `check_game` | Find mistakes or use `--graph` to see references. |
| `npm run play` | `play_game` | Try inputs without a screen and see where the rules take the player. |
| `npm run playtest risk` | `playtest_risk` | Compare cautious, greedy and novice play across seeds. |
| `npm run playtest fairness` | `playtest_fairness` | Forensics for unfair or cheap deaths across seeds. |
| `npm run playtest entropy` | `playtest_entropy` | Check input variety, paths and one-button exploits. |
| `npm run playtest pacing` | `playtest_pacing` | Check dead air, breathers, feedback and snowballing. |
| `npm run record` | `record_play` | Before changing rules, give it inputs to save a play. |
| `npm run replay` | `replay_plays` | After a change, see which saved plays now end differently. |
| `npm run content` | `list_content` | Before writing a file, look up each file, its kind and its shape. |
| `npm run edit` | `edit_content` | Change a few fields. Add `--hold` to let a person accept it first. |
| `npm run press` | `press_action` | Run `npm run press -- <key> <path> <action>`. Use `[]` for the whole file. |
| `npm run create` | `create_content` | Try `npm run create -- palette dusk --values '{"colours":["#223344"]}'`. |
| `npm run delete` | `delete_content` | Edit references first. Try `npm run delete -- palette dusk`. |
| `npm run new` | `scaffold_code` | Start a system, shader or module. Try `npm run new -- system collect`. |
| `npm run rename` | `rename_content` | Rename an id and its references. Review any code mentions first. |
| `npm run shot` | `take_screenshot` | After `npm run build`, save a picture of the game. |
| `npm run smooth` | `check_smoothness` | After `npm run build`, measure frames. “Not measured” is not a pass. |
| `npm run export` | `export_game` | Use `npm run export -- web` or `-- itch`. Only publish on request. |
| `npm run docs` | `search_docs` | Find pages with `--action search --query light`, then `--action read --path`. |
| `npm run link` | `make_link` | Only on request. Sign in first. Everything in the folder becomes public. |
| `npm run team` | `show_team` | See whether one agent or a team builds the game, and who plays each role. |

For 2D, `npm run shot -- --pipelines` also records which shaders to prepare during loading. Build again to use it.
Run `npm run check -- --fix` to restore the framework's missing or changed skills.
## Assets and optional 3D commands
2D games can brief, fetch and generate assets. For 3D, list @automataframework/world-builder in `automata.config.ts`.

| Command | MCP tool | When to use it |
| --- | --- | --- |
| `automata environment check` | `environment_check` | Check a plan before building. |
| `automata environment build` | `environment_build` | Build the scene from its plan. |
| `automata environment light` | `environment_light` | Bake lighting again. |
| `automata anatomy list` | `anatomy_list` | Find kits and their limits. |
| `automata anatomy audit` | `anatomy_audit` | Find gaps and overlaps. |
| `automata asset brief` | `asset_brief` | Describe a sprite, icon, tileset, model, texture or sound. |
| `automata asset adapters` | `asset_adapters` | Check provider setup and costs. |
| `automata asset fetch` | `asset_fetch` | Search CC0 files or save one by source and id. |
| `automata asset generate` | `asset_generate` | Estimate the cost or generate an asset from a brief. |
| `automata asset prepare` | `asset_prepare` | Prepare an exported file for the game. |
| `automata asset inspect` | `asset_inspect` | Check an asset's size and origin. |
| `automata asset place` | `asset_place` | Place an asset in a sector. |
| `automata asset list` | `asset_list` | Find prepared assets and where they appear. |
| `automata asset budget` | `asset_budget` | Check how much each sector uses. |
| `automata clip import` | `clip_import` | Fit a BVH capture to a figure and save its credit. |
| `automata splats scatter` | `splats_scatter` | Add soft shapes such as bushes and clouds. |
| `automata inspect` | `inspect_frames` | Save pictures from the inspection stations. |
| `automata inspect compare` | `inspect_compare` | Compare two inspections. |
| `automata measure` | `measure_frames` | Measure frame times on a route. |
With @automataframework/characters, follow `.agents/skills/author-a-character/SKILL.md` to make a figure.
Use `.agents/skills/direct-a-performance/SKILL.md` to move it. Use the appearance id for `automata figure author keeper`
and `automata figure pose keeper`. To bake splats, use the figure id as in `automata bake keeper-figure`.

| Command | MCP tool | When to use it |
| --- | --- | --- |
| `automata validate-template` | `validate_template` | Check the base template and joint map. |
| `automata figure limits` | `figure_limits` | Look up the range of each control. |
| `automata figure check` | `figure_check` | Check the appearance recipe. |
| `automata figure author` | `figure_author` | Build the figure from its recipe. |
| `automata figure record` | `figure_record` | Look up how a figure was made. |
| `automata figure pose` | `figure_pose` | Check joint positions during a motion. |

## Try a move
At 60 ticks per second, `[[30, { "down": ["right"] }], [10, {}]]` holds right for 30 ticks, then lets go for 10.
Walk to the starter's first yellow square with `npm run play -- --inputs '[[80,{"sticks":{"move":[1,0]}}]]'`.
Use the same flag with `npm run record`. For MCP, send the JSON as text in the `inputs` field.
