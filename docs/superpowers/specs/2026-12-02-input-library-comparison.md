# Input library comparison (FI-in)

Row FI-in of `2026-12-02-full-integration-design.md`, item I9 and the first half of C17. Lane 1, a doc. Written
2026-12-02 05:20 UTC on `main` at a6a2d9d.

**Result.** Three libraries were tried in Chromium against core's own reader. All three keep a replay exact once their
output is turned into core's `Inputs`, because a play records `Inputs`, not raw key presses. None does everything core's
reader already does: each fails at least two of the checks core passes (a quick tap, a lost window, a stick at rest,
touch, the trackpad), and each would keep its own copy of the bindings beside the one the shell already saves.
**Recommendation: keep core's reader, and add no input library.** The owner asked for a library to be found, so this
went back to the owner as one card. **Owner, 2026-12-02 05:22 UTC: "Keep our own input reader".** FI-1c is dropped.

## What core does today

`packages/core/src/features/input/read.ts` (`readInputs`, 271 lines) turns the keyboard, the gamepads, the shell's
on-screen touch controls, and the mouse and Mac trackpad on the game's picture into one `Inputs` per tick: for each
player, the actions held (`down`) and the sticks pushed (`sticks`). `controls.ts` holds the actions and the per-player
`Bindings`; `feed.ts` lets the tools play a recording in a real browser; `loop.ts` runs 60 fixed ticks a second.

What Graphify says it reaches (index at 44dce83): `readInputs` has two callers, `readControls` in
`packages/2d/src/features/run/controls.ts` and `createSession` in `packages/shell/src/features/play/session.ts`.
Its browser test is `packages/core/tests/features/input/input.spec.ts`; the replay check is
`packages/core/tests/features/world/world.spec.ts` with `replays.ts` and `fixtures/main-ea60b9d.json`. The shell keeps
each player's `Bindings` in a Nano Stores `persistentAtom` (`packages/shell/src/features/settings/settings.ts`) and the
remap screen writes them there (`packages/shell/src/features/remap/capture.ts`).

Patterns: **Command** (each action is a command; a play is the list of commands per tick, which is why replays are
exact), **Adapter** (any library would sit behind `readInputs` and give `Inputs`), **Game Loop** and **Double Buffer**
(a press that comes and goes between two ticks is kept in a pending set until the next read).

## The candidates

| Library | Version | Licence | Last release | Downloads last week | Gamepad | Mouse | Touch |
|---|---|---|---|---|---|---|---|
| core's own reader | in repo | MIT (ours) | in repo | n/a | yes | yes, plus trackpad scroll and pinch | yes, from the shell's on-screen controls |
| `pixijs-input-devices` | 0.10.1 | MIT | 2026-11-08 | 119 | yes | no (Pixi's own pointer events) | no (UI navigation only) |
| `game-inputs` | 0.8.0 | ISC | 2023-03-01 | 541 | no | yes, plus scroll | no |
| `contro` | 2.2.0 | MIT | 2022-04-27 | 22 | yes | yes | no |

Read and not tried: `@flighthq/input` 0.6.0 needs Flight's own host object (`@flighthq/host`) to attach to a page, and
has no named actions, so it is a part of another engine, not a library a game could take on its own.

## How they were tried

One page per library in Chromium (Playwright, real key presses from `page.keyboard`, a stand-in gamepad behind
`navigator.getGamepads`). Each library sits behind the same Adapter, which reads it once a tick and returns core's
`Inputs` for the world fixture game's two actions (`right` on ArrowRight or the d-pad right, `jump` on Space or face
button 1) and one stick (`move` on the left stick). The fixture's play (seeds 1, 7 and 31, 120 ticks each, the same
pattern as `world/replays.ts`) was then driven through each library twice, once by keys and once by the pad; every tick's
`Inputs` went into `recordPlay`, the recorded hash was compared with the fixture's own hash, and the play was replayed ten
times. The spike's code is kept in the project files under `input-comparison/` (`entry.ts`, `run.mjs`, `size.mjs`).

| Check | core | pixijs-input-devices | game-inputs | contro |
|---|---|---|---|---|
| Replay fixture by keys: every tick's inputs and the hash match, 10 replays the same (3 seeds) | pass | pass | pass | pass |
| Replay fixture by gamepad (3 seeds) | pass | pass | fail: no gamepad | pass |
| A key pressed and let go between two ticks still counts once | pass | fail | pass | fail |
| Rebinding jump from Space to J while playing | pass | pass | pass | pass |
| The window loses focus with a key held: the key lets go | pass | fail | pass | fail |
| Left stick: 0.6 reads 0.6, a resting 0.1 reads nothing | pass | partly: 0.1 is ignored once a deadzone is set, but 0.6 reads 0.5 | fail: no gamepad | fail: no deadzone, 0.1 reads 0.1 |
| Touch from on-screen controls | yes | no | no | no |
| Mac trackpad scroll and pinch | yes | no | scroll only | no |

The replay rows pass for every library for one reason: the play records `Inputs` after the Adapter, so the hash only
depends on what the Adapter gives. A library cannot break replays once it is behind the Adapter; it can only lose
presses before they are recorded, which is what the quick-tap and lost-window rows show.

## Rebinding

Core's reader reads each player's `Bindings` by reference at every tick, so a change on the remap screen counts at once,
and the same plain JSON is what the shell saves. Every library keeps its own binding table: `pixijs-input-devices` in
`configureBinds` (keyed by `KeyboardEvent.code`), `game-inputs` in `bind` and `unbind` (by `code`), `contro` in the
controls it builds (by `KeyboardEvent.key`, so a French AZERTY keyboard moves the keys; it also has no rebinding call,
the control has to be built again). With any of them the Adapter would copy the saved `Bindings` into the library on
every change: two copies of one setting.

## Fit with Koota and Nano Stores

- Inputs are not entities and not game state: they are the commands handed to `update` each tick, and a play is those
  commands. That stays the same with or without a library, so neither Koota nor the store changes.
- `pixijs-input-devices` is one global object for the whole page (`InputDevice`). The store is per game in
  `Context.parts` (spec I1), so two games on one page, or a test, would share one reader. `game-inputs` and `contro`
  make instances, though `contro` keeps one global flag for "the pad was used last".
- Bindings already live in a Nano Stores `persistentAtom`. Core's reader needs nothing more; each library needs the
  copy described above.
- `pixijs-input-devices` needs `pixi.js` as a peer. Core has no renderer, and the 3D package will not use Pixi, so it
  could only live in the 2D package, and 3D games would need a second reader.

## Size and upkeep

Minified and gzipped, bundled alone with esbuild (`size.mjs`; `pixi.js` left out):

| Reader | Minified | Gzipped |
|---|---|---|
| core's own reader | 3,763 bytes | 1,747 bytes |
| `pixijs-input-devices` 0.10.1 | 340,366 bytes | 102,134 bytes |
| `game-inputs` 0.8.0 | 11,186 bytes | 3,918 bytes |
| `contro` 2.2.0 | 7,125 bytes | 2,747 bytes |

`pixijs-input-devices` is the only one still moving (50 versions published since 2025-01-13, the last on 2026-11-08), but it is
still 0.x with one maintainer, and most of its size is key and pad name tables. `game-inputs` and `contro` have had no
release for over three years.

## Recommendation

Keep core's reader and add no input library. Every candidate would add a second copy of the bindings and lose presses
core keeps today, and the only maintained one is about 58 times bigger gzipped, Pixi-only and one global object per
page. Core's reader already passes the replay fixture and every check above.

Two things worth taking from `pixijs-input-devices` later, as notes, not as part of this row: its named gamepad layouts
(Nintendo face buttons swapped) and its keyboard-layout detection for showing the right key names. Each would be its
own queue row if the owner wants it.

If the owner keeps core's reader, FI-1c is dropped and FI-2 waits on FI-1b, as the queue already says. If the owner
picks `pixijs-input-devices`, FI-1c puts it behind `readInputs` in the 2D package and has to keep core's quick-tap,
lost-window, touch and trackpad handling around it, so C17's second half holds.
