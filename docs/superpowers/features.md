# Feature map

Every journey a person takes through the framework, one row each, with the test that proves it. A reviewer and a
walk use this as their list of journeys (`review`). `tests/feature-map.test.ts` fails when a row has no test, or names a
test that is not in its file. A new journey gets a row in the pull request that adds it.

Browser tests (`*.spec.ts`) run with `pnpm test:browser`, or `pnpm test:browser:pkg <package>` for one package.
The rest run with `pnpm test`, or `pnpm test:pkg <package>` after `pnpm build`.
For tests that assemble a title at runtime, the table shows the title expression from the test file.

## Installed skills and documentation

| Journey | Test | Title |
| --- | --- | --- |
| Choose a task from the starter router | `tests/Skills.test.ts` | "the router covers every skill in under 100 lines" |
| Find and read a guide offline | `packages/tools/tests/features/commands/docs.test.ts` | "docs: MCP searches and reads the installed guides offline" |
| Search for words on different lines of a page | `packages/tools/tests/features/commands/docs.test.ts` | "docs: search matches every word across a page and prefers a line with all words" |

## Time travel and test states

| Journey | Test | Title |
| --- | --- | --- |
| Scrub a long recording and start a new branch | `packages/core/tests/features/develop/travel.test.ts` | "the last 600 ticks each cost at most 29 updates, including the partial first interval" |
| Inspect each change in a frame and seek silently | `packages/core/tests/features/develop/travel.test.ts` | "a renderer watches three steps per draw, pauses the game and suppresses seek effects" |
| Rewind a restarted game before its next draw | `packages/core/tests/features/develop/travel.test.ts` | "a renderer can rewind a new game before its first draw" |
| Find a failed rule without changing the game | `packages/core/tests/features/develop/travel.test.ts` | "only a listening tool evaluates later conditions and sees failed rules without changing hashes" |
| Inspect rules after hitstop and rewind | `packages/core/tests/features/develop/travel.test.ts` | "rule history uses input frames across hitstop and drops the old branch" |
| Reject a snapshot from a discarded future | `packages/core/tests/features/develop/travel.test.ts` | "a snapshot beyond the branch cannot change the next recorded frame" |
| Open, edit and replay every example and starter | `tests/every-example-opens.test.ts` | "%s opens, moves one thing, reopens and replays" |
| Move between recorded content revisions | `packages/core/tests/features/plays/edits.test.ts` | "seeking across edits restores the content at the memento and keeps the caller files" |
| Download the original recording before branching | `packages/shell/tests/journeys/live-content.spec.ts` | "a development renderer rewinds the running game and downloads the previous branch" |
| Check input variety and one-button exploits | `packages/tools/tests/features/playtest/entropy.test.ts` | "playtest entropy: command line reports exploits and returns zero for warnings" |
| Play from a named test state | `packages/tools/tests/features/commands/test-states.test.ts` | "play --state opens a command or a play at a specific tick, then accepts more input" |
| Detect a broken save migration | `packages/tools/tests/features/commands/test-states.test.ts` | "check migrates every old save and rejects damage, the wrong version and mismatched expectations" |
| Reproduce a two-player match on a delayed connection | `packages/shell/tests/features/online-play/preview.test.ts` | "two previews reproduce packet loss, corrections and the same confirmed game" |

## Panel and button skins

| Journey | Test | Title |
| --- | --- | --- |
| Keep the unskinned menu unchanged | `packages/shell/tests/journeys/skins.spec.ts` | "A-31c a theme without skins leaves every menu pixel unchanged" |
| Resize the [Beacon Bay menu](../../examples/beacon-bay/menu.json), interact and measure text contrast | `packages/shell/tests/journeys/skins.spec.ts` | "A-31c Beacon Bay keeps pixel corners, swaps button faces and checks ink on skin pixels" |
| Check primary actions, slider focus, contrast levels, palettes and saving while hovered | `packages/shell/tests/journeys/skins.spec.ts` | "A-31c Beacon Bay keeps primary actions, keyboard sliders and accessible palettes legible" |
| Check button and panel joins without example CSS and measure RTL bounds at 100%, 125%, 150% and 200% | `packages/shell/tests/journeys/skins.spec.ts` | "A-31c button and panel skins align in RTL and have no seams without example styles" |
| Inspect skin dimensions and reject overlapping edges | `packages/tools/tests/features/check/check.test.ts` | "A-31c check reads skin headers and requires a centre pixel on both axes" |
| Check skin names and state image dimensions | `packages/tools/tests/features/check/check.test.ts` | "A-31c check resolves nested skin names and compares state pictures in pixels" |
| Validate the edges and scale | `packages/shell/tests/features/formats/feedback.test.ts` | "A-31c slices use whole picture edges and a positive whole scale" |

## Project tools

| Journey | Test | Title |
| --- | --- | --- |
| Save a local replay pack with `?playtest=1` | `packages/shell/tests/journeys/playtest-recorder.spec.ts` | "V-6 saves a loss and a checkpoint retry win locally with one Save button" |
| Ship a game without the recorder | `packages/shell/tests/journeys/playtest-recorder.spec.ts` | "V-7 excludes the recorder from the built and exported 2D starter" |
| Inspect a recorded death | `packages/tools/tests/features/playtest/fairness.test.ts` | "playtest fairness inspects a recorded incident and writes replay evidence" |
| Check pacing and replay unresponsive input | `packages/tools/tests/features/playtest/pacing.test.ts` | "playtest pacing: command line writes replayable failures and exits one for dead air" |
| Export a game for the web or itch.io | `packages/tools/tests/features/commands/export.test.ts` | "export: command line applies target and game tags and keeps only playable files" |
| Discover local and installed extensions | `packages/tools/tests/features/commands/extensions.test.ts` | "discovery reads a named package and local flags without executing them and refreshes the generated list" |
| Diagnose missing action labels and units | `packages/tools/tests/features/commands/extensions.test.ts` | "check explains how to label action parameters and give numeric values units" |
| Keep shared game assets on export | `packages/tools/tests/features/commands/extensions.test.ts` | "stripping keeps game assets shared with an extension and drops its exclusive assets" |
| Match extension names and flags | `packages/tools/tests/features/commands/extensions.test.ts` | "check compares registrations, validates the namespace and reports every different flag field" |
| Build extensions before project steps | `packages/tools/tests/features/commands/extensions.test.ts` | "the same extension steps precede config under dev, check and export, with CLI and MCP commands removed together" |
| Ship an extension on one target | `packages/tools/tests/features/commands/extensions.test.ts` | "web strips the module and its files while itch packs the same game with the module" |
| Locate references blocking an export | `packages/tools/tests/features/commands/extensions.test.ts` | "target rules take the stricter choice and report all external edges, including asset references" |
| Restore an extension subject | `packages/core/tests/features/engine/extensions.test.ts` | "a saved extension subject moves, restores and refuses a game without its store before mutation" |
| Roll back an extension store | `packages/core/tests/features/engine/extensions.test.ts` | "eight corrected ticks restore the outside store and a replay keeps its hash across player choices" |
| Keep presentation out of ticks | `packages/core/tests/features/engine/extensions.test.ts` | "prepare and draw choose the same layer without changing saved bytes, even with a retained renderer" |
| Reject a cast tick simulation | `packages/core/tests/features/engine/extensions.test.ts` | "a cast from a tick simulation cannot bypass the type guard" |
| Enlarge the scene with nearest sampling and read the previous input in both filter runners. | `packages/3d/tests/features/render-graph/filter-history.spec.ts` | api + ' upscale filters sample the previous input until history resets' |
| Pass player choices to screen filters | `packages/core/tests/features/render/filters.test.ts` | "safe receives every default and current choice before drawing a filter" |
| Call the same action from a rule and sequence | `packages/extensions/tests/features/sequences/director.test.ts` | "the outside module registers a schema and runs its action from both a rule and a sequence" |
| Refresh the HUD after a store notice | `packages/shell/tests/features/hud/read-path.test.ts` | "an outside module store repaints a game path once on notice" |
| Toggle an extension flag and read its counter | `packages/shell/tests/journeys/extensions.spec.ts` | "extension flags persist in Settings and the HUD follows a saved store" |
| Reject invalid inspector buttons before editing | `packages/core/tests/features/fields/field.test.ts` | "fieldActionOps rejects invalid buttons before planning any edits" |
| Follow a renamed item during an inspector edit | `packages/core/tests/features/fields/field.test.ts` | "a field button follows a renamed item for later sibling edits" |
| Apply a kind button at the document root | `packages/core/tests/features/fields/field.test.ts` | "a kind button always writes relative to the document root" |
| List extension buttons and stream live channels | `packages/tools/tests/features/commands/press.test.ts` | "A-32b lists buttons and channels without running code and streams enabled channels in memory" |
| Undo an inspector edit | `packages/tools/tests/features/commands/press.test.ts` | "press: command line applies one transaction and undo restores the exact bytes" |
| Press a kind, component or field button with `press_action` | `packages/tools/tests/features/commands/press.test.ts` | "press: MCP resolves a component and a field of a custom kind and returns undo" |
| Run an inspector command | `packages/tools/tests/features/commands/press.test.ts` | "press forwards the key, path and parameters to an open command from both clients" |
| Find undeclared channels and missing button targets | `packages/tools/tests/features/commands/press.test.ts` | "check and press give fixes for missing targets, commands and channel declarations" |
| Check and clean a sprite and an embedded texture | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 detects 2000 colours without marks on a sprite and inside a GLB, then checks the cleaned bytes again" |
| Preserve bilinear textures when cleaning a model | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 preparing a nearest texture leaves the bilinear picture in the same model intact" |
| Count embedded JPEG textures against memory limits | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 a nearest JPEG needs settings and counts towards texture and GPU budgets" |
| Re-import a model with saved settings | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 a re-import applies the saved transform and preserves every author field and uid" |
| Recover moved assets by digest | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 repairs a unique digest move without changing author settings or guessing between copies" |
| Check budgets before packaging | `packages/tools/tests/features/commands/assets.test.ts` | "A-32 check and export enforce the strictest enabled target, asset and class budgets" |
| Run build steps before an export | `packages/tools/tests/features/commands/export.test.ts` | "A-31b runs every step in order once before each read and packages equal output twice" |
| [Seven 100STYLE gaits for both base figures](../../packages/base-figures/README.md#walk-and-run) | `packages/base-figures/tests/gate.test.ts` | "the starter pack fits both figures at 60 Hz within 2 MB" |
| [Fingertips clear the projected hips and thighs through the walk-run blend](../../packages/base-figures/README.md#walk-and-run) | `packages/3d/tests/features/rig/locomotion.test.ts` | "keeps wrists, knees and sole contact through every stride and the walk-run blend" |
| [Walk and run the figure route](../../packages/examples-3d/figure/README.md#walk-the-route) | `packages/examples-3d/figure/tests/locomotion.spec.ts` | "M4A.1x both figures blend a walk into a run on the route" |
| Check clip sources, licence texts and notices | `tests/licences.test.ts` | "every shipped clip has one verified source" |
| Keep clip notices with the game | `packages/tools/tests/features/commands/export.test.ts` | "export puts the same clip notices and credit lines in web and itch" |
| Catch incomplete clip credits | `packages/tools/tests/features/commands/export.test.ts` | "check names the empty CC-BY-4.0 field" |
| Link to external credits in an itch.io game | `packages/tools/tests/features/commands/export.test.ts` | "itch allows expressions, relative imports and external links" |
| Pack the same files across engines and time zones | `packages/tools/tests/features/sync/zip.test.ts` | "A-31b one build has identical zip bytes in Node and Bun east and west of Greenwich" |
| Play both exported starters on a different origin | `packages/tools/tests/journeys/export.spec.ts` | "'A-31b packed ' + target + ' saves, reloads and replays in a cross-origin frame, isolation ' + isolated" |
| Add a command to a running MCP session | `packages/tools/tests/features/commands/modules.test.ts` | "A-31 MCP announces a changed list and the same command runs in both clients" |
| Build generated content before validation | `packages/tools/tests/features/commands/modules.test.ts` | "A-31 check builds before reading the project, in module and step order with equal bytes" |
| Rebuild watched inputs during development | `packages/tools/tests/features/commands/modules.test.ts` | "A-31 dev builds at startup and sends output changes only to other watching steps" |
| Create a file with a tool module's schema | `packages/tools/tests/features/commands/modules.test.ts` | "A-31 ToolModule.kinds supplies the schema and path for create" |
| Check a project with a tool module | `packages/tools/tests/features/commands/modules.test.ts` | "A-31 ToolModule.checks reports a finding from the project view" |
| Create, delete and undo content | `packages/tools/tests/features/commands/content.test.ts` | "A-31 every registered kind restores the folder on delete and on each undo" |
| Add code to a custom game | `packages/tools/tests/features/commands/scaffold.test.ts` | "new: MCP leaves custom entry code alone and shows both lines" |

## Development bridge

| Journey | Test | Title |
| --- | --- | --- |
| Try a feel row, sprite pose and player settings, then disconnect | `tests/previews.test.ts` | "A-30c disconnect restores the stage pose, feel row and access without simulation events" |
| Sample a figure without writing its joints | `tests/previews.test.ts` | "A-30c a figure samples a clip into separate joint matrices until disconnect" |
| [Muffle positioned sounds behind a wall](../examples/sound-occlusion.md) | `packages/core/tests/features/audio/effects.test.ts` | "one wall halves a positioned voice and moving the source or preview ear updates the same filter" |
| [Shape buses](../examples/audio-effects.json) and hear smooth pitch changes as 3D sounds move | `packages/core/tests/features/audio/effects.spec.ts` | "M4B.7h renders bus effects and moving head audio and releases the graph" |
| Name a sector's reverb impulse | `packages/3d/tests/features/scene/reverb.test.ts` | "a sector can name a reverb impulse without changing existing plans" |
| Audition sounds, inspect gains and move the ear | `packages/core/tests/features/audio/previews.spec.ts` | "A-30c offline auditions follow the audio clock and leave the live mix and simulation alone" |
| Check screens by size and language, then restore the page | `packages/shell/tests/journeys/previews.spec.ts` | "A-30c screen checks find nine planted faults and leave the shell and saved settings intact" |
| Inspect a game and sample declared channels once per tick | `tests/remote.test.ts` | "A-30b channel samples are once per tick and cannot change replay state" |
| Stop before a sequence step and replay placement, events and sequences | `tests/remote.test.ts` | "A-30b sequence marks rewind to the preceding tick and recorded commands replay" |
| Pause at adjacent sequence steps | `tests/remote.test.ts` | "A-30b continue after a single-tick step stops before the adjacent mark" |
| Keep sequence marks after stopping or loading a preset | `tests/remote.test.ts` | "A-30b %s preserves sequence marks" |
| Keep replayed samples out of live ticks | `tests/remote.test.ts` | "A-30b seek keeps replayed monitor values out of new ticks" |
| Reject development commands in online rooms | `tests/remote.test.ts` | "A-30b online rooms reject %s" |
| Reject a missing session and remote writes without permission | `tests/remote.test.ts` | "A-30b ports fail closed before dispatch and check each request" |

The A-30c shell audit covered 15 screens in English and Spanish at six sizes (180 combinations per profile).
Chromium and WebKit reported three labels wrapping onto a second line in Spanish at 360 × 640.

- `settings` shows “Mostrar cuadros por segundo” on two lines.
- `controls-screen` shows “Tocar en vez de mantener” on two lines.
- `saves` shows “Guardar una copia en este dispositivo” on two lines.

The check reported no problems on `splash`, `menu`, `pause`, `language`, `sound`, `access`, `colours`,
`move-controls`, `save`, `win`, `lose` or `credits-screen`. Each run attaches its own report to the journey.

## Live device preview

| Journey | Test | Title |
| --- | --- | --- |
| Preview a game on a phone and rotate access | `packages/tools/tests/features/dev/preview.test.ts` | "a tunnel keeps local hot reload and rotating it ends remote access" |

## Platform hosts

| Journey | Test file | Test |
| --- | --- | --- |
| [Pause during device loss and press Resume after each replacement](../examples/host.md) | `packages/shell/tests/journeys/host.spec.ts` | "browser host conforms and a memory game recovers a lost device without restarting" |
| Change page safe insets after resizing | `packages/shell/tests/journeys/host.spec.ts` | "the browser follows changes to the page safe area after a resize" |
| Wait for a save to reach storage | `packages/shell/tests/features/play/session.test.ts` | "manual saves announce success only after durability and report failure without a saving sign" |
| Receive the manual save result even when an autosave finishes first | `packages/shell/tests/features/play/session.test.ts` | "a later autosave preserves the pending manual save ${ok ? 'confirmation' : 'error'}" |
| Replay the original inventory offline | `packages/core/tests/features/platform/host.test.ts` | "a format 1 play freezes the initial inventory and replays without a store" |

## Game feel

| Journey | Test file | Test |
| --- | --- | --- |
| Use default feedback only for events the game leaves out | `packages/core/tests/features/feel/feel.test.ts` | "defaults belong to one simulation and any authored row owns its whole event" |
| Keep footfalls in sync as speed changes | `packages/physics/tests/features/characters/scene.test.ts` | "walk, transition, run and sprint keep one phase across speed changes" |
| [Feel a hard landing](../examples/feel.md) | `packages/worlds/tests/features/landing-feel/feel.test.ts` | "stock landings scale trauma and downward kick from the hard threshold to twice its speed" |
| Keep surface sounds when overriding landing feedback | `packages/worlds/tests/features/landing-feel/feel.test.ts` | "authored land and step rows receive positions alongside the surface sounds" |
| Track a moving target without steady lag | `packages/core/tests/features/maths/dynamics.test.ts` | "response two cancels constant-speed lag and response zero retains the damping lag" |
| Blend rotations along the shorter arc | `packages/core/tests/features/maths/quaternion.test.ts` | "yaw blends take the short arc and stay normalized near coincident endpoints" |
| Keep a shaken camera inside its sweep (use Walk in `/camera/?shake`) | `packages/3d/tests/features/camera/shake.test.ts` | "full trauma and kick at 200 percent stay inside the swept room for 600 frames" |
| Keep audio and lights steady through a hit, and skip shake in photos and 2D card frames | `packages/3d/tests/features/frame-pipeline/stage.test.ts` | "a hit shakes projection, figures and the graph together while audio, lights, photos and cards stay steady" |
| Keep pixel art on the grid when the camera shakes | `packages/2d/tests/shake.test.ts` | "shake combines noise and kick in screen pixels before zoom and pixel snapping" |
| Cover canvas edges during a shell kick | `packages/shell/tests/features/feel/feel.test.ts` | "a kick with little or no trauma keeps every corner covered at 200 percent" |
| Reduce camera shake and directional kick together | `packages/core/tests/features/feel/camera-shake.test.ts` | "reduced motion halves offset and kick, removes roll and leaves saves unchanged" |
| Let a camera kick finish when an empty kick arrives | `packages/core/tests/features/feel/camera-shake.test.ts` | "empty kicks leave the original decay deadline intact" |
| Keep short squashes within the frequency ceiling | `packages/core/tests/features/feel/squash.test.ts` | "a six-tick squash rings at the ceiling without softening" |
| Stack squash hits on the same target | `packages/core/tests/features/feel/squash.test.ts` | "overlapping hits preserve velocity, stack once per tick and clear on rewind" |
| [Make a hit sound and pause the action](../examples/feel.md) | `packages/core/tests/features/feel/feel.test.ts` | "ten hits give one impact and ten sounds" |
| Turn around a subject and frame it off centre | `packages/3d/tests/features/camera-modes/turntable.test.ts` | "a quarter turn shifts the aim along camera right without moving the eye" |
| Limit a turntable to a viewing arc | `packages/3d/tests/features/camera-modes/turntable.test.ts` | "bounded yaw and pitch stop at each end and turn back immediately" |
| Follow the walker across the harbour with the orbit rig | `packages/examples-3d/world/tests/world.spec.ts` | "cross the harbour and return on" |
| Restore the eye and direction of an older camera save | `packages/3d/tests/features/follow-look/core.test.ts` | "old orbit and shoulder saves keep the same eye and direction for a second" |
| Use each base figure's own eye level | `packages/3d/tests/features/camera/rig.test.ts` | "base figures use their own bind-pose eye heights" |
| Return from Photo Mode without losing a turn | `packages/3d/tests/features/camera/rig.test.ts` | "the default drive keeps its turn through photo mode" |
| Follow a figure at its bind-pose eye height | `packages/3d/tests/features/camera/rig.test.ts` | "target sources run in order and fall back to the moving figure and its bind-pose eyes" |
| Step out to orbit or shoulder without losing a turn | `packages/3d/tests/features/camera/rig.test.ts` | "the rig upgrades a saved shoulder drive and hands a live turn back across all modes" |
| Frame the Watchman in `/camera/` on desktop and in both phone orientations | `packages/examples-3d/camera/tests/controls.spec.ts` | "route + ' controls on ' + renderer" |
| Look down over the chest in `/camera/?rig=firstPerson` | `packages/3d/tests/features/follow-look/first-person.test.ts` | "pitch turns the eye over the chest and sweeps from the neck" |
| Turn right and hold Walk in `/camera/?rig=firstPerson` | `packages/examples-3d/camera/tests/camera.spec.ts` | "first person turns the Watchman and walks along the view" |
| Keep both feet visible and close the neck during camera transitions | `packages/3d/tests/features/camera/base-view.test.ts` | "hides the raw head, closes the neck and sees both toes without near clipping" |
| Keep hard landings above the coat in first person | `packages/characters/tests/camera.test.ts` | "Keeper clears the collar and coat front throughout a hard landing" |
| Keep the player's head shadow while looking through their eyes | `packages/3d/tests/features/camera/mask.test.ts` | "view passes hide the head, hair and head-bound garments at 23 cm while shadows keep every triangle" |
| Set head bob and vertical field of view per player | `packages/3d/tests/features/camera/drawing.test.ts` | "player preferences affect the drawn lens and stride bob without changing aim or the saved game" |
| Follow a jump at eye height in first person | `packages/3d/tests/features/follow-look/core.test.ts` | "first person follows a jump inside the air band immediately" |
| Turn with a pointer or ease into a stick turn | `packages/3d/tests/features/follow-look/core.test.ts` | "pointer turns immediately and stops on release while stick still eases in" |
| Resume smooth tracking at running speed | `packages/3d/tests/features/follow-look/core.test.ts` | "orbit hands off at 8.5 metres per second without drifting behind" |
| Keep a subject framed without jitter at the dead zone | `packages/3d/tests/features/follow-look/core.test.ts` | "the soft zone starts and stops correction at separate frame offsets" |
| Reduce follow camera shake and kick without rolling the view | `packages/3d/tests/features/follow-look/core.test.ts` | "reduced motion halves follow camera shake and kick once and removes roll" |
| Limit sprint widening and landing motion | `packages/3d/tests/features/follow-look/core.test.ts` | "first person uses one sprint response and caps the lens and landing dip" |
| Interrupt a camera blend with a new shot | `packages/core/tests/camera-rig.test.ts` | "smooth and straight blends count game ticks and restart from the displayed pose" |
| Resume a 3D camera move from an older save | `packages/3d/tests/features/camera/rig.test.ts` | "a saved elapsed glide resumes at the same tick and saves its start instead" |
| Draw a damped camera and return to the saved pose | `packages/3d/tests/features/camera/drawing.test.ts` | "orbit follows the saved target with damping and settles exactly" |
| Replay, load and correct a camera blend while the picture shakes | `packages/3d/tests/features/camera/drawing.test.ts` | "a body, shake and blend replay, load and roll back eight ticks identically in V8 and JavaScriptCore" |
| Pause a 3D camera move during a hit | `packages/3d/tests/features/camera/rig.test.ts` | "hitstop holds a camera blend and resumes on the next pose" |
| Tap and release jump while the picture holds | `packages/core/tests/features/feel/feel.test.ts` | "a paused command and a released press survive hitstop, memento restore and replay" |
| Correct an online input during a freeze | `packages/core/tests/features/feel/feel.test.ts` | "a correction inside hitstop matches an on-time run" |
| Keep the strongest kick in a batch | `packages/shell/tests/features/feel/feel.test.ts` | "the strongest kick in a batch keeps its direction" |
| Tint particles with the emitter palette | `packages/2d/tests/feel.test.ts` | "a feel burst draws its sampled colour and size on the sprite" |
| Run one table on both stages | `tests/feel.test.ts` | "the same feel table runs in a 2D and a 3D game" |

## Particle emitters

| Journey | Test file | Test |
| --- | --- | --- |
| Load [sparks](../examples/sparks.json) from a file or code | `packages/core/tests/features/emitters/particles.test.ts` | "sparks round-trip through the registered kind and expose an editor schema" |
| [Seek through overlapping bursts](../examples/emitters.md) in 2D and 3D | `packages/core/tests/features/emitters/particles.spec.ts` | "A-25f browser seeks match the particle bits from Node in 2D and 3D" |
| Keep 1,000 sampled times byte-identical across runtimes | `packages/core/tests/features/emitters/particles.test.ts` | "the original 1000 samples keep every bit in both dimensions" |
| Share [GPU sparks](../examples/emitters.md) across cameras and fall back to instanced boxes | `packages/3d/tests/engine/particles-board.spec.ts` | "draws one particle batch per burst and honours motion settings" |
| Bounce, trail and pull [GPU sparks](../examples/emitters.md) and emit children | `packages/3d/tests/engine/particle-behaviors-board.spec.ts` | "keeps sparks above the floor, trails their paths, pulls them and starts children at death" |
| Find a missing picture on the right line | `packages/tools/tests/features/check/emitter.test.ts` | "check locates a missing emitter material and suggests the listed picture" |

## Simulation-owned stores

| Journey | Test file | Test |
| --- | --- | --- |
| Keep simulation saves compatible with plain data | `packages/core/tests/features/engine/stores.test.ts` | "stores belong to one simulation and save the same JSON as plain things" |
| Deliver only the corrected score | `packages/core/tests/features/engine/stores.test.ts` | "eight corrected ticks and a recorded play keep listeners silent until drawing" |
| Check the diagonal seams and neighbouring rows of a radial shadow map | `packages/2d/tests/features/run/radial-depth.spec.ts` | "RL-1 radial depth crosses diagonals and stays in its faces and row on" |
| Aim hard and graded beams, including a turned parent | `packages/2d/tests/features/run/radial-beams.spec.ts` | "RL-3 turns a hard beam with its parent and fades a graded cone on" |
| Measure soft edges and their quality limits | `packages/2d/tests/features/run/radial-beams.spec.ts` | "RL-3 widens penumbrae across faces and falls back to crisp shadows on" |
| Replay a flickering light and reduce its motion | `packages/2d/tests/features/run/radial-beams.spec.ts` | "RL-3 replays a light sequence and respects flashing preferences on" |
| Check lamp rank through flicker and report every dropped shape and ground shadow | `packages/2d/tests/features/run/radial-budget.spec.ts` | "RL-7 ranks whole shapes, lamps and feet through flicker on" |
| Keep the player and hazard visible at low quality | `packages/2d/tests/features/run/radial-budget.spec.ts` | "RL-7 keeps the player and hazard visible with crisp low shadows on" |
| Check full-screen lighting and touch targets, then measure the [lighting budget](../../examples/budget/main.ts) in both rooms and modes | `packages/2d/tests/features/run/radial-budget.spec.ts` | "RL-7 measures lighting and fills the screen in" |
| Project a sprite or group onto the floor in the [yard at dusk](../../examples/yard/main.ts) and move the lantern around it | `packages/2d/tests/features/run/ground-shadow.spec.ts` | "RL-4 fills the yard at dusk and turns the lantern through eight positions on" |
| Compare the pillar edge with standalone lighting. Under Vintage and Modern, check that overlapping ground shadows darken the floor and leave the opaque actor unchanged. In [Lantern Bay](../../examples/lit2d/src/main.ts) use `?effect=radial`, add `&look=modern` to switch looks and press O to toggle the gull | `packages/3d/tests/features/sprites/radial.spec.ts` | "RL-5 a pillar and overlapping ground shadows under" |
| Pick the floor through a ground shadow in a flat editor pane and leave empty space unselected | `packages/2d/tests/features/run/ground-shadow.spec.ts` | "RL-4 a flat editor pane picks through a ground shadow on" |
| Fill the screen and swap hard and soft edges in the [flashlight corridor](../../examples/corridor/main.ts) | `packages/2d/tests/features/run/radial-beams.spec.ts` | "RL-3 compares the flashlight corridor at six review sizes on" |
| Move a torch between rooms in the [tiled dungeon](../../examples/dungeon/main.ts) and see which tiles block it | `packages/2d/tests/features/run/radial-tiles.spec.ts` | "RL-6 lights one tiled dungeon room through the platform and above both ramps on" |
| Leave the background unlit and explain missing lighting | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2b keeps the background unlit and warns only without lighting on" |
| Blend smoke and glass over lit cards, groups and water | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2b assigns blended cards, groups and water to receivers on" |
| Compare hand-drawn lights and shadows with a scene file | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2b matches hand and scene lights and keeps shadows on their plane on" |
| Fill the screen and toggle the lamp’s reach in the [cellar](../../examples/cellar/main.ts) | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2b lights the far wall through two arches on" |
| Compare point light and pillar edges with a reference | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2a matches the reference, eight directions and two zooms on" |
| Hang a torch on a wall and change light quality | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2a ignores the torch wall, handles a bow-tie and releases the map on" |
| Track a moving shadow and GPU resources | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2a moves a torch past a pillar for 600 frames on" |
| Inspect two pillars and a crate in a stone cellar | `packages/2d/tests/features/run/radial-light.spec.ts` | "RL-2a torch-lit cellar at five review sizes on" |
| Add a light to a scene and change it by id | `packages/2d/tests/light.test.ts` | "a timed action changes the light by its own id and clears flicker" |
| Fade overlapping sprites together and reflect a frozen copy in water | `packages/2d/tests/features/run/composition.spec.ts` | "A-25i groups fade once and water mirrors the copy before later draws on" |
| Toggle the gull shadow in [Lantern Bay](../../examples/lit2d/src/effects.ts) with O (`?effect=shadow`, `?effect=water` or `?effect=group`) | `packages/3d/tests/features/sprites/harbour.spec.ts` | "A-25i the gull casts a sharp shadow without painting a bird" |
| Check every pair of 3D look settings | `packages/3d/tests/features/look/mixes.test.ts` | "M4A.0q2 covers every pair of the nine look settings" |
| Inspect the adjustments and trace for each still | `packages/3d/tests/fixtures/mixes/record.spec.ts` | "M4A.0q2 records the pairwise stills with their traces" |
| Compare moving and settled views across a shadow boundary | `packages/3d/tests/fixtures/mixes/record.spec.ts` | "M4A.0q2 records a walk, turn and shadow crossing for each look and tier" |
| Dither a two-colour ramp with exact palette search | `packages/3d/tests/features/sprites/stage.spec.ts` | "M4A.0l the 2D runner dithers an exact two-colour ramp on" |
| Rebuild a 3D palette table after a live edit | `packages/3d/tests/features/sprites/stage.spec.ts` | "A-25c the stage takes light, haze, shadows and palette colours on" |
| Move an invisible polygon across a lit wall | `packages/3d/tests/features/sprites/stage.spec.ts` | "A-25c the stage takes light, haze, shadows and palette colours on" |
| Draw a prefab clip, shape and label with selection outside capture | `packages/2d/tests/features/run/webgpu.spec.ts` | "A-25g the stage draws prefab clips, shapes and labels and keeps selection out of capture" |
| Restart Vintage and Modern on the same lit 2D canvas | `packages/3d/tests/features/sprites/stage.spec.ts` | "A-25c the stage takes light, haze, shadows and palette colours on" |
| Drag a light on a lit 2D stage | `packages/3d/tests/features/sprites/stage.spec.ts` | "A-25g a Studio handle moves a stage light outside the captured picture on" |
| Check a scene for unregistered physics components | `packages/tools/tests/features/check/scene-2d.test.ts` | "check names unregistered physics components on 2D objects" |
| Override one axis on a prefab child with no position | `packages/2d/tests/scene.test.ts` | "a one-axis override starts the omitted axis at zero before the parent transform" |
| Edit a 2D prefab in play and preserve each copy’s overrides | `packages/2d/tests/scene.test.ts` | "a live prefab edit reaches both copies and keeps nested overrides and run changes" |
| Roll back a change to a 2D scene object | `packages/2d/tests/scene.test.ts` | "rolling back and replaying a change to one copy gives the same hash" |
| Draw a player between ticks in 2D | `packages/2d/tests/module.test.ts` | "store paths blend from the last tick while list items draw in place with one note" |
| Draw a player between ticks in 3D | `packages/3d/tests/motion.test.ts` | "a stored placement and the player scene object blend through catch-up and reset on load" |
| Move either starter player by name | `tests/starter-scene.test.ts` | "both starter players keep their path and store notices when placed by name" |
| Jump, use the current action and open Quick items by touch | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "the touch arc follows the available action and never draws a placeholder" |
| Show the current Use binding on keys and pad | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "keyboard and gamepad show the bound prompt beside a 48px quick slot" |
| Keep extra touch buttons clear in both reading directions | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "extra buttons clear the touch arc in both directions and at every box size" |
| Keep the keyboard and gamepad prompt inside the safe area without a HUD | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "without a HUD or menu the keyboard and gamepad prompt clears the safe insets" |
| Use Quick items or interact without Jump | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "without Jump the quick slot and interaction use only their own space" |
| Restore extra buttons when an interaction ends | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "extra buttons return to their exact homes after an interaction disappears" |
| Keep a saved Jump clear of the touch arc | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "a saved Jump keeps its position and size while the arc clears it" |
| Catch a returning stick in right-to-left play | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "a returning RTL stick stays under the thumb on release and a second touch" |
| Change HUD and menu paint without moving controls or text | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "themes leave every element and text run fixed across the forty scenes" |
| Group stats and open the map from the HUD | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "only a roomy game box shows the full map" |
| Read a pickup and dismiss a sign by its countdown strip | `packages/shell/tests/journeys/ui-v2-hud.spec.ts` | "the pickup and sign mirror in RTL and the entire countdown strip dismisses" |
| Read a score on the HUD | `packages/shell/tests/features/hud/read-path.test.ts` | "HUD store paths repaint on notice and plain paths compare after each frame" |

## Local editing and sync

| Journey | Test file | Test |
| --- | --- | --- |
| Move a coin through four editing routes | `packages/tools/tests/features/sync/local.test.ts` | "code, JSON, the CLI and a live sync port give the same edit hash" |
| Recover a project after an interrupted save | `packages/core/tests/features/files/folder.test.ts` | "every interrupted write recovers either the old project or the entire transaction" |
| Keep a file changed outside the editor | `packages/core/tests/features/files/folder.test.ts` | "replaying a committed journal preserves and reports an intervening file edit" |
| Share edits across three clients | `packages/rooms/tests/sync.test.ts` | "three clients converge on 1000 mixed submits across delayed blob checks" |
| Reconnect after history compaction | `packages/rooms/tests/sync.test.ts` | "a compacted client rebases dependent edits and reports conflicts without losing work" |
| Retry a Git decision after later edits | `packages/rooms/tests/sync.test.ts` | "retrying Git decisions after compaction preserves later edits to both files" |
| Resolve a Git conflict while other edits continue | `packages/core/tests/features/sync/port.test.ts` | "an open Git conflict keeps its older base through concurrent log edits and a decision" |
| See an edit during a pause | `packages/core/tests/features/engine/paused.test.ts` | "an edit of a paused game is drawn once, and the simulation is not touched" |

## Smooth motion

| Journey | Test file | Test |
| --- | --- | --- |
| Play the same run on fast screens. | `packages/core/tests/features/input/loop.test.ts` | "60, 90, 120 and 144 Hz expose the same tick hashes and the exact share left after each frame" |
| Hold the picture while waiting for a player or a load. | `packages/core/tests/features/input/loop.test.ts` | "paused frames hold their share, waits drop time, and frozen ticks pin the picture until play resumes" |
| Pause a game or replay and take a save picture. | `packages/shell/tests/features/play/session.test.ts` | "menus, pause and replay hold still, saves show the newest tick, and hitstop ends on the first moving tick" |
| Move sprites between ticks. | `packages/2d/tests/motion.test.ts` | "onDraw sees blended sprite positions, scales and short turns for objects and entities" |
| Cross a portal or respawn without sliding. | `packages/extensions/tests/features/levels/levels.test.ts` | "a door crossing and a respawn cut the motion of the same player for one tick" |
| Move through a scene and load a save. | `packages/3d/tests/motion.test.ts` | "a mesh, named scene object, lamp and camera move between ticks and cuts draw in place" |
| Keep a sword on a [hand socket](../examples/figure3D.json) through a walk, jump and saved game. | `packages/3d/tests/features/figure-read/sockets.test.ts` | "A-26a a sword stays in the hand through a walk, a jump and a load" |
| Correct the sword position when a jump arrives late. | `packages/3d/tests/features/figure-read/sockets.test.ts` | "A-26a a late jump rolls the sword back with its owner" |
| Move an item to a different socket or release it in place. | `packages/3d/tests/features/figure-read/sockets.test.ts` | "A-26a changing hands, missing sockets and detaching preserve the last valid pose" |
| Suggest a rig joint for a misspelled socket in `automata check`. | `packages/tools/tests/features/commands/bake.test.ts` | "A-26a check names a socket with a misspelled rig joint and suggests the mapped name" |
| Draw separate copies of a figure. | `packages/3d/tests/motion.test.ts` | "two owners and a pose entity keep separate joints through reordering and blend translation, turn and size" |
| Recover from late online input. | `packages/core/tests/features/rollback/session.test.ts` | "corrected ticks keep entity and camera motion but a loaded memento cuts both" |
| Catch up without blending across missed frames. | `packages/3d/tests/motion.test.ts` | "two ticks without a drawing discard old camera, mesh and figure values but resample a live actor" |
| Scale words and sprites. | `packages/2d/tests/motion.test.ts` | "detached sprite options expire after catch-up and scaled text keeps its anchor" |
| Use `/looks/?pixel=low` for 240 lines with snapped vertices or `/looks/?pixel=high` for 480 lines. Both fill the screen with point filtering and finish with the Automata 56 palette. | `packages/3d/tests/vintage/pixel-grid.spec.ts` | "Vintage fills the screen with nearest pixels and supports whole and sharp scaling without settled flicker or resource growth" |
| Reduce Vintage render lines with camera distance while keeping GPU memory flat and matching fixed-grid ambient occlusion through the last row and column. | `packages/3d/tests/vintage/line-scale.spec.ts` | "Vintage reduces lines with camera distance at constant GPU bytes" |
| Mix colours with three RGB rows and an exposure in stops. | `packages/core/tests/features/render/colour-matrix.test.ts` | "colourMatrix validates three affine rows and exposure in stops" |
| Keep the subject inside the safe area when the device turns. | `packages/3d/tests/features/cameras/photo-frame.test.ts` | "a rolled photo fills portrait and landscape with the target centred in the safe area" |
| Check photo colours against the headless camera. | `packages/3d/tests/features/cameras/photo.spec.ts` | "colourMatrix matches 1,000 seeded colours per preset and exposure on " |
| Capture the winning photo camera after scene filters and before display effects. | `packages/3d/tests/features/cameras/photo.spec.ts` | "capture all six photo settings after palette snap in Plain, Vintage and Modern on " |
| Move spotlights and shadows. | `packages/3d/tests/motion.test.ts` | "Vintage spotlights follow their ids and turn the short way with moving shadows and sunlight" |
| Update a lamp in the current frame. | `packages/3d/tests/module.test.ts` | "a Vintage lamp updated during game preparation is blended before drawing" |
| Rank local lights before the quality or capacity cut. | `packages/3d/tests/features/look/lamp-contract.test.ts` | "C3 both looks rank before the cut and report the limiting resource" |

## Separate games on one page

| Journey | Test file | Test |
| --- | --- | --- |
| Run two games whose traits share a name. | `packages/core/tests/features/engine/isolation.test.ts` | "two games on one page can update and restore different traits with the same name" |
| Learn which trait is missing before a save loses it. | `packages/core/tests/features/engine/isolation.test.ts` | "saving names a trait the game uses but forgot to list" |
| Learn in the first tick that a trait is not listed. | `packages/core/tests/features/engine/traits.test.ts` | "spawn refuses a trait or a relation that is not listed and says where to add it" |
| Play every example and starter with each trait listed. | `tests/registered-traits.test.ts` | "%s lists every trait it uses: 300 ticks, a save and a load" |

## Events, names and required traits

| Journey | Test file | Test |
| --- | --- | --- |
| React to an event in the same tick. | `packages/core/tests/features/engine/events.test.ts` | "observers run inside trigger, the game first and then its modules in order, and see the payload and the target" |
| See which events trigger each other without end. | `packages/core/tests/features/engine/events.test.ts` | "events may nest sixteen deep, and one more prints the chain and leaves the simulation usable" |
| Load a save without repeating its events. | `packages/core/tests/features/engine/events.test.ts` | "a load brings back what observers did and does not call them again" |
| Fire rules from the game's own events. | `packages/core/tests/features/engine/events.test.ts` | "the trigger names of rules become events when the engine is built" |
| Find any thing by its path. | `packages/core/tests/features/engine/subjects.test.ts` | "a path finds an object in a shared thing, whichever way it writes its place" |
| Say who the player is, for one player or two. | `packages/core/tests/features/engine/subjects.test.ts` | "with two players a function says whose thing is meant, and the keys stay the same after a load" |
| Move a thing of a 3D scene by its name. | `packages/3d/tests/features/scene/subjects.test.ts` | "a thing of the scene is found by its path or its name, where this run left it" |
| Edit a 3D scene file while the game runs, and see it drawn. | `packages/3d/tests/module.test.ts` | "a live edit of the scene file is drawn, also when the run moved nothing" |
| Give a trait what it needs. | `packages/core/tests/features/engine/traits.test.ts` | "a trait brings the traits it requires and never replaces a value that is there" |
| Learn that nothing fires a rule. | `packages/tools/tests/features/check/game.test.ts` | "check reports a rule whose trigger nothing fires, with its line and the closest event" |
| Learn that the player's path leads nowhere. | `packages/tools/tests/features/check/game.test.ts` | "check reports the player path "%s"" |
| Learn that old saves need a step for a trait. | `packages/tools/tests/features/check/game.test.ts` | "check records which traits need others, and asks for a world step when one starts to need more" |
| Add an event from a package of your own. | `tests/consumers/packed.test.ts` | "the installed extension earns one point per tick, hears its own event, and replays to the same hash" |
| Draw a layer from an installed extension and switch it off. | `tests/consumers/packed.test.ts` | "the packed 3D frame traces the sky node and filter and toggles only the stars" |
| Build an extension’s files before checking, exporting and previewing a game. | `tests/consumers/packed.test.ts` | "full builds precede check and export, and dev watches inputs without rebuilding its own output" |
| Find the same extension command from the terminal and MCP. | `tests/consumers/packed.test.ts` | "CLI and MCP discover and remove the command together and export lists the contributed target" |

## Scenes, tweens and timelines

| Journey | Test file | Test |
| --- | --- | --- |
| Start, pause and stop scenes side by side. | `packages/core/tests/features/engine/scenes.test.ts` | "scenes run side by side in the order they started, and a paused one waits" |
| Change scenes from a system without surprising the others. | `packages/core/tests/features/engine/scenes.test.ts` | "what a system asks for happens at the end of the tick, before the tick number goes up" |
| Leave a scene and find its things gone. | `packages/core/tests/features/engine/scenes.test.ts` | "stopping a scene removes what it made in the order of a save, and nothing else" |
| Save and load in the middle of a scene. | `packages/core/tests/features/engine/scenes.test.ts` | "a save in the middle of scenes plays on as the run it came from" |
| Move a number over time. | `packages/core/tests/features/engine/tweens.test.ts` | "a tween is a function of the tick, ends on its target and then leaves the state" |
| Play a cutscene with markers. | `packages/core/tests/features/engine/tweens.test.ts` | "a timeline moves its tracks by one clock and tells each marker once" |
| Learn which tween already moves a number. | `packages/core/tests/features/engine/tweens.test.ts` | "a second tween of one number names the first, and may start once it is free" |
| Hold a tween during a hitstop. | `packages/core/tests/features/engine/tweens.test.ts` | "hitstop holds a tween and a timeline still and does not repeat a marker" |
| Correct a tween after late online input. | `packages/core/tests/features/engine/tweens.test.ts` | "a rollback in the middle of a tween ends as a run that knew every input" |

## Starting again and cleaning up

| Journey | Test file | Test |
| --- | --- | --- |
| Start again 40 times in one world. | `packages/core/tests/features/engine/lifecycle.test.ts` | "40 restarts keep one world and free everything else, and each run equals a new simulation" |
| Learn who holds the open worlds. | `packages/core/tests/features/engine/lifecycle.test.ts` | "a development build warns at 12 open worlds and refuses the 17th, naming each holder" |
| Learn everything that failed to stop. | `packages/core/tests/features/engine/lifecycle.test.ts` | "shared things stop newest first, and all their errors come in one" |
| Follow a subject while it crosses a still area and reaches the camera limits | `packages/2d/tests/camera.test.ts` | "the camera follows once per tick, respects the still area and clamps its centre" |
| Keep the camera inside the level when one viewport dimension is invalid | `packages/2d/tests/camera.test.ts` | "the rig ignores invalid viewport dimensions independently" |
| Hold at the stage edge and leave it consistently | `packages/2d/tests/camera.test.ts` | "a stationary subject beyond the limits leaves the camera at rest on odd and even ticks" |
| Keep following until the subject returns inside 90% of the still area | `packages/2d/tests/camera.test.ts` | "follow continues through the outer tenth of the still area and stops inside it" |
| Start at rest after a target change or cut | `packages/2d/tests/camera.test.ts` | "changing the subject or cutting to a shot discards follow velocity" |
| Resume 2D camera follow after a save | `packages/2d/tests/camera.test.ts` | "two runs and a save during follow give identical hashes every tick" |
| Load a saved camera move and return to a previous subject | `packages/2d/tests/camera.test.ts` | "a saved blend resumes on the same tick and hands back to the newest winning request" |
| Convert stage pixels to world units at three scales | `packages/2d/tests/camera.test.ts` | "stage pixels map to world units and back with y inverted and independent depth" |
| Choose terrain tiles by sides or corners | `packages/2d/tests/terrain.test.ts` | "all 16 side and 47 corner patterns select the matching tile" |
| Seek to a place on a patrol | `packages/2d/tests/path.test.ts` | "seeking a patrol reproduces the exact positions and state hashes on both sides of a checkpoint" |
| Follow the same patrol in the game and the tools | `packages/2d/tests/features/run/path.spec.ts` | "the browser samples a patrol with the same bits as the host" |
| Paint a tile and inspect the planes in the layers pane | `packages/2d/tests/features/run/planes.spec.ts` | "planes mix display bytes, redraw one block and separate at depth without changing the game" |
| Pan through pixel art on planes at different speeds | `packages/2d/tests/features/run/planes.spec.ts` | "a slow camera shifts each plane by whole pixels for 600 frames with zero shimmer" |
| Draw a sprite around its pivot, flip it, tint it, sample a turned picture, cut out an edge and sort a batch | `packages/2d/tests/features/run/webgpu.spec.ts` | "shared quads match the reference pixels, order and atlas draw count" |
| Replay a clip from a saved tick | `packages/2d/tests/clip.test.ts` | "a clip holds each picture for its ticks and replays from a saved tick to the same hash" |
| Draw each consecutive atlas run in order and preserve word edges on dark and light backgrounds | `packages/2d/tests/features/run/webgpu.spec.ts` | "one draw per atlas run blends in display values and preserves soft letter edges" |
| Release changing labels at the end of a run | `packages/2d/tests/features/run/webgpu.spec.ts` | "100 changing labels over 600 frames leave no word textures after shutdown" |
| Share scene depth with 2D cards on both backends | `packages/2d/tests/features/run/webgpu.spec.ts` | "S29 cards cross a turned box and keep pixel art sharp over a perspective scene" |
| Keep one 2D renderer through many runs. | `packages/2d/tests/motion.test.ts` | "40 runs share one render owner and keep the same atlas until final teardown" |
| Keep one 3D renderer through many runs. | `packages/3d/tests/module.test.ts` | "40 runs share one stage, each starts without the frames of the last, and the stage closes once" |
| Clear the last run from the screen on a new game, a retry or a load. | `packages/shell/tests/features/play/session.test.ts` | "a new game, a retry and a load each tell the renderer that the last run ended, and a step does not" |
| Play many games in one tools process. | `packages/tools/tests/features/commands/plays.test.ts` | "play, record and replay let go of their world, so one process can run more than 16 of them" |

## Source modules

| Journey | Test file | Test |
| --- | --- | --- |
| Check source sizes across the workspace. | `tests/scripts/check-line-budgets.test.ts` | "workspace sources fit their budgets" |

## Refactor baseline

| Journey | Test file | Test |
|---|---|---|
| Check every game, look and tier against the [recorded corpus](../../tests/characterization/README.md) | `tests/scripts/characterization.test.ts` | "every playable game has a tick trace, S21 result, frame and isolated timing" |
| Distinguish a change in lighting from a change in provenance | `tests/scripts/characterization.test.ts` | "a changed light coefficient moves the digest and a changed stamp does not" |
| Identify shared game data before a save hides it | `tests/scripts/characterization.test.ts` | "S21 reports the first path to shared data, cycles, invalid numbers and non-data values" |
| Report tick and frame times without another browser worker | `packages/shell/tests/journeys/characterization.spec.ts` | "report the middle tick and frame time of five runs per game" |
| Load with a key held and press it again after release | `packages/core/tests/features/game/take-press.test.ts` | "a load forgets both input frames and does not turn a held key into a fresh press" |
| Restore a buffered input during rollback | `packages/core/tests/features/game/take-press.test.ts` | "rollback restores a held key and its unconsumed buffered press, including its original age" |
| Hear each sound once through rollback and resynchronization | `packages/core/tests/features/rollback/effects.test.ts` | "a plan emits two identical sounds once each even across corrections and resynchronization" |

## 3D renderer modules

| Journey | Test file | Test |
| --- | --- | --- |
| Load 3D game definitions without a graphics device | `tests/looks/node-import.test.ts` | "S22 importing 3D games and the starter in plain Node loads no GPU or PixiJS modules" |
| Register 3D content and submit moving shadows for one frame | `packages/3d/tests/module.test.ts` | "module3D registers content, isolates renderers and resets moving contacts before each frame" |

## The render owner and shaders in TSL

| Journey | Test file | Test |
| --- | --- | --- |
| Blend vertex, height and slope layers in both looks, use mask maps in Modern, compare weathering and switch each physical lobe on mesh and splat figures | `packages/3d/tests/engine/layers-lobes-weathering-board.spec.ts` | "blends layers, weathers surfaces and lights mesh and splat finishes" |
| Shift a texture with height, compare fine detail across renderers with anti-aliasing off, and break up repeated tiles on curved walls | `packages/3d/tests/engine/surface-detail-board.spec.ts` | "shifts, filters and projects surface textures" |
| Project, fade and clear runtime marks, including on a distance-scaled Vintage grid | `packages/3d/tests/engine/decals-board.spec.ts` | "projects, fades and clears runtime decals" |
| Compare the outline and Fresnel rim with the unmarked figure and inspect surface finishes and projected marks at Station 5 | `packages/3d/tests/engine/station-materials.spec.ts` | "shows the material station with linked passes and projected marks" |
| Outline a mesh, show it behind a wall and flash one instance | `packages/3d/tests/engine/material-passes-board.spec.ts` | "draws a hull, occluded silhouette and shared flash" |
| Compare five material recipes on a figure in front of and behind a wall | `packages/3d/tests/engine/material-recipes-board.spec.ts` | "draws five material recipes on both sides of a wall" |
| Locate a broken material chain | `packages/tools/tests/features/check/material-passes.test.ts` | "three links fit, a fourth names every file and line" |
| Draw through a stencil mask on either backend | `packages/3d/tests/features/render-graph/seams.spec.ts` | "A-24c masks the same square on WebGPU and WebGL2" |
| Share a light, tint a batch of boxes and capture a still grade | `packages/3d/tests/features/render-graph/seams.spec.ts` | "A-24c batches 100 tints, shares light and repeats debanding on" |
| Grade a stage and inspect independent LCD histories in three flat panes | `packages/2d/tests/features/run/webgpu.spec.ts` | "A-25 grades 2D bytes without a tone curve and keeps three LCD histories separate" |
| Pick sprites and visible owners in either projection, and pick gizmos immediately with outlines or depth fading | `packages/3d/tests/features/picking/picking.spec.ts` | "A-29 owner and sprite picks in both projections" |
| Pick through clear 2D texels, respect draw order on the nearest plane and give shell controls and gizmos priority | `packages/2d/tests/features/run/planes.spec.ts` | "A-29 solid texels, blended and raw quads, panes and interface priority" |
| Try every example on the [game cheatsheet](../cheatsheet.md) | `tests/cheatsheet.test.ts` | "A-29 every example on the cheatsheet compiles against the public entries" |
| Move an editor camera and inspect marks without changing captured pixels | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-25 keeps overlays out of captures and each pane has its own history" |
| Check which filters run after the 3D grade | `packages/tools/tests/features/check/looks.test.ts` | "automata check notes a scene filter before grade and leaves display filters alone" |
| Capture full HD and high-density phone pictures | `packages/tools/tests/features/commands/registry.test.ts` | "shot preserves the three original profiles and accepts full HD and a 390 point phone" |
| Prepare a 2D stage while the loading bar advances, with identical pictures on both backends | `packages/tools/tests/journeys/pipelines.spec.ts` | "warms before play and matches all cold frames" |
| Ignore stale shader names and surface real build errors | `packages/core/tests/features/render/programs.spec.ts` | "warming skips stale names and rejects a broken shader even when compilation resolves" |
| Start a lit 2D game from the menu for a timed screenshot | `packages/tools/tests/features/commands/shot.spec.ts` | "shot: command line: a picture of the built game on a phone, once it reaches the tick" |
| Record a game's startup pipelines with a screenshot | `packages/tools/tests/features/commands/shot.spec.ts` | "shot --pipelines records the built starter and lists its canonical file once" |
| Open and close a renderer 40 times without leaving anything behind | `packages/core/tests/features/render/owner.spec.ts` | ": 40 renderers on new canvases leave nothing behind" |
| Start 40 runs on one canvas with one renderer | `packages/core/tests/features/render/owner.spec.ts` | ": 40 runs on one canvas keep one renderer and its counts" |
| Pick any of the 65,535 owner ids without changing the picture | `packages/core/tests/features/render/owner.spec.ts` | ": a pick reads every owner id and leaves the main picture alone" |
| See each colour as it was given | `packages/core/tests/features/render/owner.spec.ts` | ": colours reach the picture as they were given" |
| Pick the solid thing behind a clear one | `packages/core/tests/features/render/owner.spec.ts` | "a clear thing keeps the id of the solid thing behind it" |
| Draw the same on WebGL2 with every extension hidden | `packages/core/tests/features/render/owner.spec.ts` | "WebGL2 draws the same with every extension hidden, and asks only for the recorded names" |
| See one console error for a broken shader | `packages/core/tests/features/render/programs.spec.ts` | ": a broken draw beside a good one is one console error, in each of 24 runs" |
| Learn which shader does not build, on both backends | `packages/core/tests/features/render/programs.spec.ts` | ": a broken shader fails every build of its text, and the next good one builds" |
| Use the colour functions of the looks from TSL | `packages/core/tests/features/render/shaders.spec.ts` | ": the tone curve is within one level of its reference" |
| Use the shared 3D functions from TSL | `packages/3d/tests/features/shaders/shaders.spec.ts` | ": every shared function gives the numbers of its reference" |
| Draw the Plain look and the automata look from TSL | `packages/3d/tests/features/shaders/shaders.spec.ts` | ": both looks are the picture of their reference" |
| Draw a skinned mesh with the Plain look from TSL | `packages/3d/tests/features/shaders/programs.spec.ts` | ": the plain mesh is lit, skinned and hidden behind the scene" |
| Fail the lint on a mistake in a TSL module | `tests/scripts/lint-shaders.test.ts` | "mistake + ' fails the lint'" |
| Keep a 360-line view at every short side, overlay passes, fill a pane and inspect node timings | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-23 exact grids, shared attachments, pane, validation and trace" |
| Keep live mesh and splat render objects and GPU bytes flat through 200 frames of each look | `packages/examples-3d/world/tests/sustained.spec.ts` | "sustained live figures on" |
| Pan past a doorway and compare its moving and settled shadows at the same pose | `packages/3d/tests/journeys/moving-camera.spec.ts` | "Modern High keeps occlusion on the doorway from frame zero through a pan" |
| Check full-resolution doorway occlusion on WebGPU through the same pan | `packages/3d/tests/journeys/moving-camera.spec.ts` | "Modern Ultra keeps occlusion on the doorway from frame zero through a pan" |
| Walk from Bay to Hall and compare 12 moving and settled camera angles at each stop | `packages/3d/tests/journeys/moving-camera.spec.ts` | "Modern walkthrough compares moving and settled views through a full turn at Bay and Hall" |
| Turn from the first stick input, track the same brickwork on the walk to the pier and check both sides of the harbour for bright wall joints on the round trip | `packages/3d/tests/journeys/moving-camera.spec.ts` | "Vintage keeps the market wall in shadow while walking to the pier" |
| Walk the harbour and change figure views through five look switches at Low on six layouts and Medium on a portrait tablet | `packages/examples-3d/world/tests/sustained.spec.ts` | "sustained play" |
| Match the recorded pass order and vary individual effect settings | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-23 executes the recorded Modern passes on every tier" |
| Compare a box contact line and a half-shadowed floor on WebGPU and WebGL2 | `packages/3d/tests/features/render-graph/occlusion.spec.ts` | "separates ambient occlusion from sun contacts" |
| Compare ambient occlusion, blurs, temporal smoothing and bloom across backends | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-23 candidate pictures agree on WebGPU and WebGL2" |
| Draw mixed lighting and pass settings, report missing inputs and retain the requested light | `packages/3d/tests/features/render-graph/graph.spec.ts` | "module3D keeps custom nodes across view rebuilds and shuts them down between runs" |
| Explain each WebGL2 adjustment while retaining file sizes | `packages/3d/tests/features/frame-pipeline/pipeline.test.ts` | "WebGL2 fits every changed program line to A4 and preserves the three sizes" |
| Start a new run without blending in the previous picture | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-24d Modern discards temporal history when a run ends" |
| Rebuild a view while keeping a custom node alive until release | `packages/3d/tests/features/render-graph/graph.spec.ts` | "module3D keeps custom nodes across view rebuilds and shuts them down between runs" |
| Bind stock materials per look and render owner | `packages/3d/tests/features/materials/binding.test.ts` | "binds stock materials only on an opened owner" |
| Blend translucent rain over the sky | `packages/core/tests/features/render/programs.spec.ts` | "translucent rain leaves only uncovered sky in destination alpha" |
| Compare Day cobbles in Vintage and Modern, check Vintage iron against Dusk paving and check that Night and Rain floors stay readable and darker than Day | `packages/examples-3d/looks/tests/lighting.spec.ts` | "surface lighting and grounding on" |
| Check [blue clay](../examples/blue-clay.json) and compare stock surfaces in both looks | `tests/material-kinds.test.ts` | "Both looks bind the same 22 stock materials at every wear level" |
| Repair colour previews and locate an unregistered shader | `packages/tools/tests/features/check/materials.test.ts` | "check repairs swatches once and refuses ambiguous suns and unknown shaders" |
| Switch the lighthouse and reflected light at [Lantern Bay](../../examples/lit2d/src/main.ts) (`?quality=low` keeps the beacon and doorway lit) | `packages/3d/tests/features/sprites/harbour.spec.ts` | "A-25c switch the lighthouse and reflected light at" |
| Rotate the phone in Lantern Bay and return to portrait | `packages/3d/tests/features/sprites/harbour.spec.ts` | "A-25c keep the whole harbour framed through a round trip from portrait" |
| Light [Lantern Bay](../../examples/lit2d/src/main.ts) and match the nearest palette colours | `packages/3d/tests/features/sprites/stage.spec.ts` | "A-25c the stage takes light, haze, shadows and palette colours on" |
| Light a sprite like a wall in both looks | `packages/3d/tests/features/sprites/sprites.spec.ts` | "A-25k a lit sprite matches a wall in Vintage and Modern on" |
| Face the camera and keep pixel edges sharp | `packages/3d/tests/features/sprites/sprites.spec.ts` | "A-25k all three billboard modes keep hard texels from three cameras on" |
| Read the camera position and heading without drawing a frame | `packages/3d/tests/features/camera/rig.test.ts` | "the headless rig faces north then east without changing the state hash" |
| Track a fixed goal through six turns of the view | `packages/extensions/tests/features/compass/facing.spec.ts` | "CAM-59 the host compass follows the view through a turn" |
| Group nearby goals and pins without hiding cardinal directions | `packages/extensions/tests/features/compass/compass.test.ts` | "CAM-55 letters turn independently of grouped marks" |
| Convert a map pin to a compass position | `packages/extensions/tests/features/compass/compass.test.ts` | "CAM-56 pins invert the map plane on x and z" |
| Find a broken compass map reference on its line | `packages/tools/tests/features/check/compass.test.ts` | "CAM-57 check points to the compass map line when the id belongs to another kind" |
| Start a saved camera rig from a preset | `packages/3d/tests/features/camera/rig.test.ts` | "each preset fills ordinary fields, and a label alone changes nothing" |
| Keep the camera looking down during a blend | `packages/3d/tests/features/camera/rig.test.ts` | "an isometric orbit keeps its pitch through the first and last ticks of a blend" |
| Light an orthographic view on high quality | `packages/3d/tests/features/look/orthographic.test.ts` | "high quality orthographic nodes pack the light grid beside a single shadow cascade" |
| Follow a subject along a rail with collision and wall fade | `packages/3d/tests/features/camera/rig.test.ts` | "a rail following a subject stops at walls and fades blocking props" |
| Keep a box, a splat and sprites the same size at any depth | `packages/3d/tests/features/sprites/sprites.spec.ts` | "A-26 orthographic boxes, splats and all three billboards keep their pixel size on" |
| Cut through a plan and inspect front and side views | `packages/3d/tests/features/render-graph/graph.spec.ts` | "A-25 keeps overlays out of captures and each pane has its own history" |
| Pick through a hole in a sprite and see its shadow | `packages/3d/tests/features/sprites/sprites.spec.ts` | "A-25k cutouts, shadows, picking, layers and raw depth on" |
| Sort two blended sprites around a glass pane | `packages/3d/tests/features/sprites/sprites.spec.ts` | "A-25k Vintage sorts same-atlas sprites across glass by layer and order on" |
| Keep both figures in view on a phone | `packages/3d/tests/features/sprites/library.spec.ts` | "A-25k frame both figures on load and after each rotation" |
| Play a clip on a world sprite | `packages/3d/tests/features/sprites/scene.test.ts` | "a sprite3D plays core clip pictures on their ticks and replays to one hash" |
| Visit the [HD-2D library](../../packages/3d/examples/hd2d/src/room.ts) | `packages/3d/tests/features/sprites/library.spec.ts` | "A-25k turn through the night library and switch from Vintage to Modern" |
| Draw lit, unlit and raw meshes and figures with each look | `packages/3d/tests/features/shading/shading.spec.ts` | "A-24e shading on boxes, skinned meshes and splats on" |
| Keep unlit pixels unchanged beside a shadowed floor and wall | `packages/3d/tests/features/shading/shading.spec.ts` | "Modern High and Ultra preserve unlit colour beside an occluded corner on webgpu" |
| Draw a sphere with both looks and [ink](../examples/ink.json), then recover from a failed shader | `packages/3d/tests/features/materials/material.spec.ts` | "A-24 lit sphere, studio shader and mapped fallback" |
| Preserve the colour of mortar in Modern texture mipmaps | `packages/3d/tests/modern/materials.test.ts` | "Modern filters the tinted body and the original mortar together without changing the shared picture" |
| Grow and dry puddles across look changes | `packages/3d/tests/features/materials/puddles-glass.test.ts` | "a shared presentation clock carries wetness across looks and resets for stills and rewinds" |
| Capture settled rain and freeze ripple motion | `packages/3d/tests/features/shaders/weather.spec.ts` | 'M4A.0g rain settles, freezes and overlaps drops on ' + api |
| See the far side of a glass box in both looks | `packages/3d/tests/features/shaders/weather.spec.ts` | 'M4A.0g a glass box shows its far face under both lights on ' + api |
| Compare light lists for 32 lamps | `packages/3d/tests/features/materials/material.spec.ts` | "A-24 compares the light-clusters candidate with the framework on WebGPU" |

## 3D texture preparation and inspection

| Journey | Test file | Test |
| --- | --- | --- |
| Prepare a sound for a seamless loop with a fixed duration | `packages/world-builder/tests/sound.test.ts` | "RST-80 check the seam and crossfade without shortening a loop" |
| Decode a baseline JPEG and write the same PNG on either runtime | `packages/world-builder/tests/jpeg.test.ts` | "RST-91 Node and Bun produce identical pixels and PNG bytes" |
| Paint the margin around a UV island | `packages/world-builder/tests/pictures.test.ts` | "a single UV texel paints exactly eight layers in all directions" |
| Inspect each station through the command line and MCP | `packages/tools/tests/features/commands/packs.spec.ts` | "RST-12 and RST-90 the installed inspection pack saves repeatable native station pictures and reports" |
| Measure shimmer during a hold and a slide | `packages/world-builder/tests/inspect.test.ts` | "flicker counts a recurring flash once and measures crawl over the overlap" |
| Compare inspection reports | `packages/world-builder/tests/inspect.test.ts` | "inspect compare names changed numbers, pictures and missing stations" |

## 3D stage, surfaces, looks and scenes

| Journey | Test file | Test |
| --- | --- | --- |
| Use public package entries across package boundaries. | `tests/package-boundaries.test.ts` | "package source uses public entries across package boundaries" |
| Map pictures to a palette, paint UV gutters and write PNGs with `@automataframework/world-builder/pictures` in a page. | `packages/world-builder/tests/architecture.test.ts` | "kinds and pictures load without Node, navcat or math" |
| Register sector plans with `@automataframework/world-builder/kinds` in the browser. | `tests/package-boundaries.test.ts` | "the public sectors kinds entry has no transitive Node imports" |
| Keep shared settings and grade data independent of both adapters. | `packages/3d/tests/architecture.test.ts` | "RST-45 shared settings and grade data have no shader or renderer dependencies" |
| Wrap a built-in look with a game-side `FramePipeline3D`. | `packages/3d/tests/features/frame-pipeline/stage.test.ts` | "a game can wrap Plain without changing what the built-in look draws" |
| Compare filtered splat vertices and skin weights across engines. | `packages/3d/tests/features/splat-surface/levels.test.ts` | "Node and Bun produce identical vertex, joint and region bytes for both filtered levels" |
| [Pull back from a figure](../../packages/examples-3d/figure/README.md) through both detail changes while tracking coverage and GPU bytes. | `packages/3d/tests/features/splat-surface/levels.spec.ts` | "filtered splat levels through a four-second pullback on ${backend}" |
| Cap opaque splats and cull hidden centres. | `packages/3d/tests/features/splat-surface/reference.test.ts` | "opaque splats respect the 0.45 NDC cap and cull hidden centres" |
| Fade splats over their depth radius. | `packages/3d/tests/features/splat-surface/reference.test.ts` | "the near walk fades across one depth radius without exceeding the cap" |
| Filter skinned splat radii and opacity. | `packages/3d/tests/features/splat-surface/reference.test.ts` | "skinned reference splats use filtered coverage within the 0.45 NDC cap" |
| Check the near walk, orthographic near plane and frustum pan on both backends. | `packages/3d/tests/features/splat-surface/mixed.spec.ts` | "3D-24 and 3D-25 mixed depth, owners and one-word switch" |
| Draw 128 joints and the unpruned 87-joint figure within one pixel in the shared figure pass. | `packages/3d/tests/journeys/bone-rows.spec.ts` | "RST-101 every vertex follows its joints on ${backend} with shared figure draw" |
| Accept a 128-joint rig and report the limit on the 129th joint. | `packages/3d/tests/features/bone-rows/rows.test.ts` | "RST-102 both rig readers keep 128 joints and name both counts at 129" |
| Read the same packed bone rows in GLSL and WGSL. | `packages/3d/tests/features/bone-rows/rows.test.ts` | "RST-102 both shader blocks read the same three vec4 columns per joint" |
| Pack up to 128 joints into 6,144 bytes for both renderers. | `packages/3d/tests/features/bone-rows/rows.test.ts` | RST-102 both shader blocks read the same three vec4 columns per joint |
| Validate `LookSettings` and keep shared controls when changing presets. | `packages/3d/tests/features/look/settings.test.ts` | "RST-112 frozen looks keep independent controls across a lighting change" |
| Draw with the first available look when a file requests unknown lighting. | `packages/3d/tests/features/frame-pipeline/pipeline.test.ts` | "unmatched lighting draws with the first pipeline and leaves the file intact" |
| Compare the six Modern and five Vintage files with the original frame uniforms. | `packages/3d/tests/features/look/parity.test.ts` | "all eleven atmospheres reproduce the original frame uniforms" |
| Check card colour and occlusion with forward tone mapping on WebGPU | `packages/3d/tests/features/render-graph/cards.spec.ts` | "S29 cards cross a forward-toned world on webgpu" |
| Check card colour and occlusion with post-processing on WebGPU | `packages/3d/tests/features/render-graph/cards.spec.ts` | "S29 cards cross a post-toned world on webgpu" |
| Check card colour and occlusion with forward tone mapping on WebGL2 | `packages/3d/tests/features/render-graph/cards.spec.ts` | "S29 cards cross a forward-toned world on webgl2" |
| Check card colour and occlusion with post-processing on WebGL2 | `packages/3d/tests/features/render-graph/cards.spec.ts` | "S29 cards cross a post-toned world on webgl2" |
| Keep contact shadows when the light budget changes | `packages/3d/tests/modern/lighting.test.ts` | "Modern packs contacts after the active light slots at every level" |
| Tile Ultra shadows without reducing resolution | `packages/3d/tests/features/look/parity.test.ts` | "Ultra keeps every shadow tile at full resolution on an 8192 pixel device" |
| Compare the graph settings for every look at all four quality levels. | `packages/3d/tests/features/look/parity.test.ts` | "A-23 gets the old pipeline numbers at every level of every look file" |
| Size the canvas from the active look or the shell cap. | `packages/3d/tests/features/frame-pipeline/stage.test.ts` | "each look cell replaces the shell cap and the device still limits the canvas" |
| Check dependencies for a named look or a manifest preset. | `packages/tools/tests/features/check/looks.test.ts` | "automata check accepts all built-in looks with 3D and requires custom look packages" |
| Check the five grade vectors and the filters shared by both looks. | `packages/3d/tests/features/look/settings.test.ts` | "RST-114 filters, mood grades and the five packed vectors" |
| On `/looks/`, compare five moods and source and palette textures in Vintage and Modern. Replay at three tiers and switch lighting and textures every 30 ticks. | `packages/examples-3d/looks/tests/presets.spec.ts` | 'RST-25 RST-46 courtyard moods, textures and replay on ' + backend |
| Compare all seventeen controls against the neutral frame on both backends. | `packages/3d/tests/modern/effects.spec.ts` | 'RST-114 neutral and individual ' + lighting + ' grade controls on ' + backend |
| Compare specular light in a crevice and in the open. | `packages/3d/tests/modern/effects.spec.ts` | "RST-115 Modern shader pixels preserve detail, move history and scatter bright light" |
| Apply specular occlusion only on tiers with GTAO. | `packages/3d/tests/modern/effects.test.ts` | "RST-115 only the two GTAO tiers attenuate specular light" |
| Shrink and restore a skinned cloud, mask regions, pose a mesh and replay morphs and joint flexion on both backends. | `packages/3d/tests/features/splat-surface/levels.spec.ts` | "external cloud, region mask and posed morph on" |
| On `/seams/?dust=1`, switch the wings to hide one dust region and switch back to restore it. | `packages/examples-3d/seams/tests/seams.spec.ts` | "external dust follows the wing change on" |
| Load an external cloud and keep opaque and translucent points in their regions. | `packages/3d/tests/features/gltf-splats/cloud.test.ts` | "outside clouds use the live figure levels" |
| Keep masked meshes and splats within eight WebGPU vertex buffers, including after a resize. | `packages/3d/tests/features/figure-draw/vertex.test.ts` | "masked figure buffers fit WebGPU before and after capacity reuse" |
| Replace cloth on a registered figure and restart each drawn copy. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "runtime cloth combines part-local rows, poses capsules and releases old copies on replacement and clear" |
| Remove and register the same deformer again. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "a stale remover cannot remove a later registration of the same deformer" |
| Keep a short bang near the scalp while longer locks swing. | `packages/characters/tests/guides.test.ts` | "open guides preserve strand order, linear displacement and the short bang limit" |
| Mark covered roots and upper guide nodes with zero displacement under a hat. | `packages/characters/tests/guides.test.ts` | "hat boundaries separate guides and only restrain the first two nodes" |
| Keep wisps on their outer locks without moving the roots. | `packages/characters/tests/strands.test.ts` | name + ' measures fitted rows across lining, layers, pieces and wisps, excluding scalp and lashes' |
| Separate overlapping rows of covered and exposed roots. | `packages/characters/tests/guides.test.ts` | 'interleaved hat roots keep separate ' + (closed ? 'closed' : 'open') + ' guide rings' |
| At 60 and 30 fps, keep hair clear of the hat, collar and face, the skirt clear of the calf and the jacket over the shirt and skin with its collar closed. Limit hem travel to 3 mm and soft panel travel to 5 mm. | `packages/cloth/tests/clearance.test.ts` | testId + ' fitted mesh clearance' |
| Let the tips move below the fitted brim. | `packages/characters/tests/strands.test.ts` | "Keeper binds the fitted separates hat without restraining the lower locks" |
| Blend garment springs and carry narrow bands with the fabric beneath them. | `packages/characters/tests/garment-binding.test.ts` | name + ' blends garment springs by distance and orders parents by depth' |
| Turn a gust across the figure. | `packages/cloth/tests/lifecycle.test.ts` | "scalar wind matches positive X velocity and crosswind moves the tip along Z" |
| Keep resting springs clear of the body and block windblown hair and cloth with posed capsules. | `packages/cloth/tests/figure.test.ts` | id + ' rests outside body capsules and clears them in a gust' |
| Move a figure’s hair after a turn and let it settle. | `packages/cloth/tests/chains.test.ts` | "hair swings after a turn, settles and repeats at equal ticks" |
| Keep spring motion out of saved state. | `packages/cloth/tests/extension.test.ts` | "the same seed and ticks hash equally while the drawing provider moves hair" |
| Enable joint flexion with `flexion: true` on its own, or disable it with `flexion: false` when a deformer is active. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "flexion is computed from the pose without a cloth callback or integration history" |
| Reject invalid morph weights even on figures without morph targets. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "figures without targets still reject invalid morph weights" |
| Keep posed and rigged parts under the same owner separate across frames. | `packages/3d/tests/modern/effects.test.ts` | "posed parts keep identity rows when a rigged sibling shares the owner" |
| Resize a cloud and keep its existing draw buffers. | `packages/3d/tests/features/figure-live/update.test.ts` | "a hundred swaps reuse the largest cloud buffers" |
| Replay a pose after seeking and check stage order and removal. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "deformers replay in stage, order and id order" |
| Call `registerFigure` after opening the stage, move a mesh and cloud with `updateFigure`, then free both with `releaseFigure`. | `packages/3d/tests/journeys/figure-live.spec.ts` | "RST-106 and RST-107 live figure and RST-105 region parity on ${backend} with ${look}" |
| Keep live geometry out of saves and coalesce repeated edits to each part. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-107 only the stage holds the copies and each dirty part uploads once" |
| Reject invalid live figure edits without changing the figure. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-106 invalid registrations and updates leave the old figure intact" |
| Change positions without changing normals supplied through the same array. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-106 positions and normals remain independent even when registered from the same array" |
| Keep the `FigureBatch` tag and mask specific to each draw. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-103 and RST-108 figure defaults, overrides and tags belong to the queued draw" |
| Draw two outfits through a custom pipeline with region bytes, unsigned layer masks and per-draw tags. | `packages/3d/tests/journeys/outfits.spec.ts` | 'RST-103 and RST-108 a public pipeline draws only the selected layers on ' + backend |
| Decode manifest layer numbers in primitive order. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-108 manifest primitives carry their own layer in decoded order" |
| Author both supplied figures in a browser over `memoryFolder`. | `packages/characters/tests/author.spec.ts` | "author both supplied figures in memory without Node" |
| Hide a garment and swap a belt with `layerMask`. | `packages/characters/tests/standalone.test.ts` | "RST-108 draw a default outfit, hide a layer and swap a belt" |
| Expand indexed regions, copy live updates and free the region buffer. | `packages/3d/tests/features/figure-live/live.test.ts` | "RST-104 live region bytes follow indexed corners, copy updates and release their storage" |
| Read manifest region bytes in mesh and splat draw order. | `packages/3d/tests/features/figure-live/live.test.ts` | 'RST-104 manifest regions follow ' + surface + ' geometry order' |
| Load baked RGBM pixels across split PNG data chunks. | `packages/3d/tests/features/baked-light/atlas.test.ts` | "RGBM pixels are identical with one or four IDAT chunks" |
| Compare [/looks/?globalLight=probes](/looks/?globalLight=probes) on High and [/looks/?globalLight=screen](/looks/?globalLight=screen) on Ultra. All three lighting styles default to baked light. Probe light uses surface visibility to limit leaks across walls. Screen light tints the bounce with each receiving surface's diffuse colour and falls back to probes without WebGPU and `rg11b10ufloat-renderable`. | `packages/3d/tests/engine/global-light-board.spec.ts` | "bounds probe leaks and resolves screen light in both projections" |
| Compare `?filter=bilinear` and `?filter=bicubic` in [/tinted-glass/](/tinted-glass/) at Medium or above. Both use the same baked RGBM charts. A single texel gives identical light with either filter. Retro and painted surfaces keep their vertex lighting unless given an explicit atlas and no painted light. | `packages/3d/tests/engine/lightmap-filter-board.spec.ts` | "smooths baked shadow edges in physical, retro and painted lighting" |
| Read all five PNG row filters in baked RGBM lightmaps. | `packages/3d/tests/features/baked-light/atlas.test.ts` | "every baked region matches the original RGBA pixels in both readers" |
| Preserve optional texture coordinates and covering layers on splats. | `packages/3d/tests/features/glb-write/regions.test.ts` | "optional splat atlas coordinates and covering layers preserve the original bytes when absent" |
| Round-trip `_REGION` and primitive extras through mesh and splat files. | `packages/3d/tests/features/glb-write/regions.test.ts` | "RST-104 region bytes and primitive extras round trip through both readers" |
| Reject malformed `_REGION` accessors. | `packages/3d/tests/features/glb-write/regions.test.ts` | "RST-104 reject invalid _REGION accessors on meshes and splats" |
| Bake the region of the corner with the largest barycentric weight. | `packages/3d/tests/features/glb-write/regions.test.ts` | "RST-104 the heaviest vertex owns each splat on a reordered triangle" |
| Keep both bake formats byte-identical when `_REGION` is absent. | `packages/3d/tests/features/glb-write/regions.test.ts` | "RST-104 region-free bakes keep the original format 1 and 2 bytes" |
| Compare frames with missing, zero and nonzero regions in Vintage and Modern. | `packages/3d/tests/journeys/figure-live.spec.ts` | "RST-106 and RST-107 live figure and RST-105 region parity on ${backend} with ${look}" |
| Use regional footprints for baked splats while keeping live splats unchanged in Vintage. | `packages/3d/tests/vintage/core.test.ts` | "RST-105 only baked splats use the regional footprint in Vintage" |
| Use regional footprints for baked splats while keeping live splats unchanged in Modern. | `packages/3d/tests/modern/splat-regions.test.ts` | "RST-105 only baked splats use the regional footprint in Modern" |
| Open `/seams/` first for a live figure change. | `tests/scripts/preview-route.test.ts` | "maps Step 23 packages and the active previews" |
| On `/seams/`, wrap Vintage to recolour Paper Wings by region. Morph the live figure, hide and show both layers with Trim, then swap spots for bands. | `packages/examples-3d/seams/tests/seams.spec.ts` | "RST-121 Morph changes the wings on ${backend} at ${width}x${height}" |
| On `/seams/?surface=mesh` or `?surface=splat`, use Tint to add four inks, Morph to reverse them, Swap to paint a rectangle and Trim to expose the green lining. | `packages/examples-3d/seams/tests/seams.spec.ts` | paper overlays and lining on |
| On `/seams/?surface=dust`, tap Tint to colour just the left half of a cloud with no atlas. | `packages/examples-3d/seams/tests/seams.spec.ts` | external dust without _ATLAS_UV tints only the selected region on |
| On `/seams/?surface=mesh&lamp`, paint the paper under a warm point light. | `packages/examples-3d/seams/tests/seams.spec.ts` | a warm point light reaches the painted mesh in |
| Keep surrounding texels intact when painting part of a figure overlay. | `packages/3d/tests/features/figure-draw/overlays.test.ts` | painting an interior patch uploads only that rectangle and preserves every surrounding channel |
| Preserve the intact leak report and replay the garment bake on both runtimes. | `packages/characters/tests/wear.test.ts` | covered garment samples replay across Node and Bun with wears |
| On `/seams/`, tint Sun and Moon and track the visible layers in Plain, Automata and Modern. | `packages/examples-3d/seams/tests/seams.spec.ts` | look + ' recolours Paper Wings and tracks layers on ' + backend |
| Bundle a game with either look on its own. | `tests/looks/one-look.test.ts` | "RST-45 single-look games never bundle the other renderer" |
| Replay Lantern Yard under each look and check every tick. | `tests/looks/look.test.ts` | "RST-46 Lantern Yard hashes every tick independently of the selected look" |
| Replay the same walk at three quality levels and change looks every 30 ticks. | `packages/tools/tests/journeys/look.spec.ts` | "RST-46 the Lantern Yard recording keeps every hash across tiers and switches" |
| Keep the camera, figures and wall, check Less motion and release graphics memory on each switch. | `packages/tools/tests/journeys/look.spec.ts` | "RST-113 RST-47 RST-60 RST-85 switch on the next frame and release both looks on ${backend}" |
| Keep the 3D starter player facing the same direction while idle. | `tests/starter-scene.test.ts` | "the 3D starter keeps its exact initial facing on the first idle tick" |
| Accelerate and turn gradually in the 3D starter, coast to a stop on release and start a new game at rest. | `tests/starter-scene.test.ts` | "the 3D starter eases into a turn, coasts on release and resets both responses" |
| Resume a turn in the 3D starter and replay the same movement tick for tick. | `tests/starter-scene.test.ts` | "the 3D starter replays each tick and resumes a turn from a save" |
| Walk to three goals in [/starter-3d/](/starter-3d/) and keep the same camera and figure when switching styles. | `packages/tools/tests/journeys/starter-3d.spec.ts` | "RST-47 switch styles and reach all three goals in the 3D starter on ${backend}" |
| Load each unmodified atmosphere in Modern. | `packages/3d/tests/modern/sky.spec.ts` | "keeps all eleven gradient presets pixel identical" |
| Open [/looks/?depthOfField=photo&focusDistance=3.45&aperture=1.4](/looks/?depthOfField=photo&focusDistance=3.45&aperture=1.4) for a cutscene shot. Change the distance to move focus or use f/16 to reduce blur. HDR film spreads bright points into discs before bloom and tone mapping. Set `focusStrength=0` to compare the sharp image. On Ultra, use `depthOfField=always` during play. | `packages/3d/tests/engine/depth-of-field-board.spec.ts` | "resolves near, middle and far focal planes across all three looks" |
| Open /looks/?motionBlur=always&shutter=0.008 and move the camera on Ultra. Try `photo` for photos and cutscene shots only. Less motion disables the pass. | `packages/3d/tests/engine/motion-blur-board.spec.ts` | "gathers motion only for the selected camera shots" |
| Open /looks/?cameraSky=fog&exposure=fixed and switch looks. A camera chooses its own atmosphere before local volumes blend selected groups by priority and object id. Box sizes are half extents, sphere radius is x and the fade runs inward. Compare a clear room with its foggy monitor, then cross the boundary and change the lens settings. | `packages/3d/tests/engine/atmosphere-views-board.spec.ts` | "keeps the yard fog on the monitor and exposes each camera independently" |
| Open /looks/?lightVolumes=1 to see a beam, halo and cone. Check that a closed door hides the cone on the test board. | `packages/3d/tests/modern/light-volumes-board.spec.ts` | "clips beams, cones and halos at the courtyard walls" |
| Compare [a wide panel](/looks/?look=modern&areaLights=on&atmosphere=night) with [the unlit panel](/looks/?look=modern&areaLights=off&atmosphere=night) at High or Ultra. Vintage uses a point at the centre. | `packages/3d/tests/engine/area-lights-portals-board.spec.ts` | "rectangular area lights" |
| Compare [projected spot masks](/looks/?lightCookies=on&atmosphere=night) with [plain cones](/looks/?lightCookies=off&atmosphere=night) at medium or higher. Switch lighting and check the beams on the courtyard walls. | `packages/3d/tests/engine/spot-cookies-board.spec.ts` | "shades spot cones with profiles and projected cookies" |
| Open /looks/?volumes=1 and switch between modern and vintage. Add &fog=froxel on WebGPU to see fog volumes across open sky and geometry with `physical` lighting and `post: 'film'`. The `retro` and `painted` presets show local fog only on surfaces backed by geometry. Non-froxel analytic fog evaluates up to four volumes on those surfaces. Check the box, sphere and downward cone, then compare a clear room against the surrounding fog in the board. | `packages/3d/tests/engine/fog-volumes-board.spec.ts` | "blends local fog in the courtyard" |
| Open /modern/?look=modern&fog=froxel at Medium or above. Look through the Bay at the sunlit mist and check the warm lamp on the right. Change fog height and resize the view. | `packages/3d/tests/modern/fog.spec.ts` | "froxel fog reads height and stabilizes across resize" |
| Turn the camera in /modern/?look=modern&fog=froxel&hdr=false. Compare the wood and sky with HDR while temporal AA, occlusion and contact shadows are active. | `packages/3d/tests/modern/fog.spec.ts` | "froxel fog preserves LDR surface brightness and motion with extra targets" |
| In /modern/?look=modern&fog=froxel&sky=scattering&hdr=false, check that fog covers the sky on WebGL2 and in LDR with extra render targets. | `packages/3d/tests/modern/fog.spec.ts` | "froxel fog covers LDR scattering sky before FXAA and with extra targets" |
| Move the sun across the gradient sky. Check its bright side with clouds off, layered and volumetric on WebGPU. | `packages/3d/tests/modern/clouds.spec.ts` | "clouds keep the gradient sun on the same side in all three modes" |
| U2f unified engine gate. Check the two-column trace table for shading-specific rules. | `tests/architecture/no-locked-feature.test.ts` | "only plain and engine select trace rules" |
| U2f matrix guard. Build and destroy each shading and switch combination on both backends and check every input has a writer. | `tests/looks/matrix.test.ts` | "engine graph" |
| Open /modern/?station=world, press Splat to compare surfaces and Walk to break the gate. | `packages/3d/tests/engine/phase8-skin-eyes-board.spec.ts` | "opens the world station and breaks the gate" |
| Open /modern/?station=one-engine and switch presets at the One engine station. | `packages/examples-3d/modern/tests/modern.spec.ts` | "one engine opens directly with cross-preset switches" |
| Compare lighting and post in /looks/?station=one-engine. | `packages/examples-3d/looks/tests/looks.spec.ts` | "one engine switches shading and post in the courtyard" |
| Open /modern/?station=weather. Use Mood to select a layer and Splat to switch it. Walk returns to the bay. | `packages/examples-3d/modern/tests/modern.spec.ts` | "Station 2 switches the weather layers and returns to the bay" |
| Open /modern/?station=reflections. Mood changes the sky, Tier selects the quality and Splat switches between the effects and the baseline. | `packages/examples-3d/modern/tests/phase3-station3-board.spec.ts` | "Station 3 compares reflections and live baked sky in the hall" |
| Open /modern/?station=geometry. Walk moves between the urns and the brass inlay. Mood selects detail and culling or grass. Splat switches the selection. | `packages/examples-3d/modern/tests/phase4-station4-board.spec.ts` | "Station 4 compares detail and culling on the same garden walk" |
| Check that sheltered ground stays dry and free of snow in all three looks. Compare rain, wetness, crystals, spindrift and reduced motion. | `packages/3d/tests/engine/weather-snow-board.spec.ts` | "switches weather layers and freezes falling and drifting snow" |
| Open /modern/?look=modern&sky=scattering&clouds=volume at High. Compare the layer and volume across viewport sizes. | `packages/3d/tests/modern/clouds.spec.ts` | "clouds shade sunlight and reproject over resize" |
| Open /modern/?sky=scattering at Medium or above and move the sun. | `packages/3d/tests/modern/sky.spec.ts` | "rebuilds the scattering sky only when the sun or air changes" |
| Open /modern/?time=day at Medium or above and follow the sun for one minute. | `packages/3d/tests/modern/clock.spec.ts` | "time of day moves the scattering sky from morning to noon to sunset" |
| Match the Modern sky to the fog and grade in all five moods while preserving Day. | `packages/3d/tests/modern/lighting.test.ts` | "sky preserves Day calibration and follows the fog and grade in every mood" |
| Reuse the same sky mipmaps when returning to a mood. | `packages/3d/tests/modern/lighting.test.ts` | "sky cube mipmaps survive a mood cycle and distinguish resolution and sunlight" |
| Derive mesh and splat shaders, draw circular disks and style outline colour and depth thresholds. | `packages/3d/tests/features/look/figure-style.test.ts` | "main and secondary figure commands use both selected sources" |
| Set grid line increments and camera cut speed. | `packages/3d/tests/features/look/lines.test.ts` | "eight-line grids snap on cuts, fit the output and accumulate slower rates across frames" |
| Derive looks with `extendLook` and keep custom nodes local to each view. | `packages/3d/tests/engine/extend-look.test.ts` | "derived looks keep custom nodes local to the main or second view" |
| Register looks with `createLook` from `@automataframework/3d/look`. Switch Vintage and Modern by touch and keyboard across twelve examples, including `/looks/` and `/modern/`. | `packages/examples-3d/modern/tests/switch.spec.ts` | "RST-46 and RST-47 switch a running example by touch and keyboard in ${name} on ${backend}" |
| Set up Vintage and Modern with the guide in either starter. | `packages/tools/tests/features/check/starter-skills.test.ts` | "RST-69 and RST-82 both starters teach the public look adapters" |
| Load regional lightmaps in Modern and allow explicit overrides. | `packages/3d/tests/modern/look.test.ts` | "Modern loads region maps on stage preparation unless the game supplies its own" |
| Blend the sky over [baked courtyard surfaces](../../packages/examples-3d/looks/README.md) in both looks. | `packages/3d/tests/engine/baked-sky-board.spec.ts` | api + ' blends sky light on a baked wall in physical, retro and painted lighting' |
| Compare a probe-lit box with the lightmapped wall at four stations in [/modern/](/modern/). | `packages/examples-3d/modern/tests/modern.spec.ts` | 'RST-87 compare a probe-lit box with the lightmapped terrace at four stations ' + backend + ' ' + level |
| Reuse fresh coarse bakes and enforce the 60-second preview budget. | `tests/scripts/environment-examples.test.ts` | "RST-86 selected examples bake once and full setup skips fresh coarse profiles" |
| Record the coarse profile and reject stale test manifests. | `packages/world-builder/tests/bake-profile.test.ts` | "RST-86 the coarse profile is internal and old test manifests are stale" |
| Rebake light with the recorded profile and compare coarse and default [lightmaps](../../packages/world-builder/README.md#baked-light). | `packages/world-builder/tests/bake-profile.test.ts` | "RST-86 coarse and default bakes share shell UVs, atlas dimensions and two-texel gutters" |
| [Bake lightmaps and probes with optional material bounce and denoising](../../packages/rust-baker/README.md) | `packages/rust-baker/tests/rust-baker.test.ts` | "alternate bake hashes track tracing options and materials independently of worker count" |
| Replay a light bake with `automata environment light yard --keep`. | `packages/world-builder/tests/baker-seam.test.ts` | "environment light keeps a replayable AFLB job only on request" |
| Bake regional lightmaps and check the gutters and PNG bytes. | `packages/world-builder/tests/lightmaps.test.ts` | "RST-87 regional RGBM charts have disjoint two-texel gutters and identical bytes in both runtimes" |
| Run `automata measure /modern/ --local` or omit `--local` and open the printed address on a phone. Add `--heat` for ten minutes. | `packages/world-builder/tests/measure.test.ts` | "automata measure records a fixed tier and checks all six frame gates" |
| Press Walk past the Box in [/modern/](/modern/) to watch the Bay through a panning camera. Press Walk again to return. | `packages/examples-3d/modern/tests/modern.spec.ts` | 'Live Bay monitor on ' + backend |
| Switch shading in place and compare painted light in a stone room, at dusk, on a figure and on a calibration wall. | `packages/3d/tests/engine/painted-board.spec.ts` | "renders the four painted board scenes" |
| Check ambient scatter in a sunless film sky, then turn off the light and verify that a photo clears the remaining fog history. | `packages/3d/tests/engine/atmosphere-board.spec.ts` | "film sky scatters ambient light and retains froxel history until a photo" |
| Try `/looks/?reflections=probes` from Medium quality. Compare box projection, overlapping probes, the matte floor and the live pillar over baked reflections on both backends. | `packages/3d/tests/engine/reflection-probes-board.spec.ts` | "projects baked reflections and keeps probes on screen misses" |
| Open `/looks/?reflections=planar` to see the courtyard mirror. Check the marker in a mirror and on still water, including the hidden side and the High and Ultra limits. On Modern High, compare the displayed colour with the reflected view and check that scene depth stays intact through ambient occlusion and temporal anti-aliasing. | `packages/3d/tests/engine/planar-mirror-board.spec.ts` | "reflects only the front of a flat mirror or still water" |
| Render a meadow with physical, retro and painted lighting. On both renderers, check the empty floor, fixed roots and downwind gusts. Blade length stays within 2% of rest and reduced motion matches zero wind. | `packages/3d/tests/engine/foliage-board.spec.ts` | "keeps a windy meadow still with less motion" |
| Compare a red pillar over polished and matte floors with reflections off, on and backed by an HDR panorama. Contact shadows preserve the reflected side face and the reflection fades at the screen edge. Try `/looks/?reflections=screen` at High or Ultra. | `packages/3d/tests/engine/reflections-board.spec.ts` | "reflects the pillar only on the smooth floor" |
| Walk around a wall in [/looks/?gpuCulling=1](/looks/?gpuCulling=1). Compare every pixel and object ID with direct draws for physical, retro and painted lighting on WebGPU and WebGL2. | `packages/3d/tests/engine/gpu-culling-board.spec.ts` | "preserves every visible pixel while walking around an occluder" |
| Approach a mesh in physical, retro and painted lighting. Check complementary coverage and the pixel change on each of eight frames on both renderers. | `packages/3d/tests/engine/detail-levels-board.spec.ts` | "tiles both mesh levels on every step of a slow approach" |
| Light a glossy metal sphere and a matte sphere with a two-colour HDR panorama. Turn it 180 degrees, raise its strength, switch to EXR and restore the default sky. Compare physical, retro and painted lighting on both backends. | `packages/3d/tests/engine/environment-board.spec.ts` | "lights metal and matte surfaces from both float formats" |
| Switch the same courtyard between gradient and scattering skies, distance, height and froxel fog, and layer and volume clouds. Check floor lighting, brighter clouds and the original sky colour through gaps on both backends. | `packages/3d/tests/engine/atmosphere-board.spec.ts` | "switches sky, fog and clouds in the courtyard" |
| Check that all six lamp faces shadow only the surface behind a blocker on both backends. | `packages/3d/tests/engine/lamp-faces.spec.ts` | "shadows only receivers behind the blocker on each lamp face" |
| Try [/looks/?chromaticAberration=1&lensFlare=0.5&deband=strong&antiAliasing=edges](/looks/?chromaticAberration=1&lensFlare=0.5&deband=strong&antiAliasing=edges). Compare zero strength, less motion, both dither strengths and edge smoothing under physical, retro and painted lighting. | `packages/3d/tests/engine/lens-filters-board.spec.ts` | "lens filters preserve neutral frames and change all three lights when enabled" |
| Open [Station 7](/modern/?station=camera) and press Walk to compare sharp and f/1.4 shots. The watchman stays sharp while the distant lamps blur more at f/1.4 than at f/8. Try `aperture=8`, `motion=on`, `deband=strong`, `flare=on`, `aberration=on` or `aa=edges`. | `packages/3d/tests/engine/upscale-station7-board.spec.ts` | "Station 7 frames the watchman between garden lamps and foliage" |
| Compare [spatial](/modern/?station=camera&upscale=spatial) and [temporal](/modern/?station=camera&upscale=temporal) at 75% against [off](/modern/?station=camera&scale=reduced). All three fill the display with opaque pixels. Low and Medium use spatial for both reconstruction requests. | `packages/3d/tests/engine/upscale-station7-board.spec.ts` | "reconstructs a reduced view at each tier and forgets resized history" |
| Compare eight subpixel camera positions on a normal-mapped corridor wall. Check highlight variance and baked reflection visibility in both looks on both backends. Try `/looks/?specular=aa` or `/looks/?specular=bent` at Medium or higher. | `packages/3d/tests/engine/specular-aa-board.spec.ts` | "stabilizes moving highlights and occludes corridor reflections" |
| Compare cached sun depth, wider penumbras under raised objects and direct sun occlusion from posed bones across all lit looks and both projections. Try `/looks/?shadows=static`, `?shadows=soft` at High or `?shadows=capsule` from Medium. | `packages/3d/tests/engine/sun-shadows-board.spec.ts` | "caches sun depth, softens distant shadows and grounds posed bones" |
| Switch sun shadows and local lamps on the same courtyard, then fill and drain the basin under screen and film on both backends. | `packages/3d/tests/engine/shadows-water-board.spec.ts` | "switches sun maps, lamp shadows and water in place" |
| Switch between screen and film in the courtyard on both backends. Check sky gradients and contact shadows with retro and painted lighting, plus water and sky normals with physical lighting. | `packages/3d/tests/engine/post-board.spec.ts` | "switches screen and film in place across all shading modes" |
| Open `/looks/?look=modern&grid=1&pixel=low` to combine a 120-line vertex grid with a 240-line picture. Check motion with camera jitter and warp-only filters, Bayer coverage in colour, depth and picking, translucent splat and sprite fades, and both palette lookup paths. | `packages/3d/tests/engine/grid-board.spec.ts` | "aligns snapped motion, ordered coverage and palette output" |
| Set `bake.tintedShadows` in a [sector plan](../../packages/examples-3d/tinted-glass/public/content/gallery.json) and compare `/tinted-glass/` with `/tinted-glass/?tint=off`. The gallery lamp uses `directSurfaceOnly` to show transmitted light on the floor without adding it to probes or bounced light. | `packages/examples-3d/tinted-glass/tests/tinted-glass.spec.ts` | "tints the floor in Modern and Vintage" |
| Set `bake.coplanarCull` in a [sector plan](../../packages/examples-3d/coplanar/public/content/inlay.json) to remove hidden shell triangles and recess only the overlapping parts behind lower-ID, same-facing spans and static models. Exposed edges stay flush. Opposite walls stay intact. Compare the moving camera at `/coplanar/` and `/coplanar/?cull=off`. | `packages/examples-3d/coplanar/tests/coplanar.spec.ts` | "the inlay stays steady in Modern and Vintage during a camera sweep" |
| Set `bake.cornerOcclusion` in a [sector plan](../../packages/examples-3d/corners/public/content/cove.json) and compare `/corners/` with `/corners/?corners=off`. | `packages/examples-3d/corners/tests/corners.spec.ts` | "shades baked corners in Modern and Vintage" |
| Compare painted shadows, warm window light and additive vertex lamps in the Vintage courtyard at `/looks/?vertexLight=both`. | `packages/3d/tests/features/render-graph/painted-light.spec.ts` | "Vintage paints built and imported vertices and keeps live resources flat" |
| Draw a second camera with `renderView`, sample its previous picture with `drawSprite3D` and free it with `releaseView`. Each camera keeps its own history. Cameras can share an inactive look at different qualities. Rejected display filters leave the budget intact. Over-budget views keep their picture. | `packages/3d/tests/features/render-graph/second-views.spec.ts` | api + ' second cameras keep their pictures, history and lifetime separate' |
| Open `/modern/?station=lighting` and compare sun shafts, froxel fog and the same view with `&shafts=off`. The windows guide the bake. High adds the panel light, soft sun shadows and a flat reflection. After renderer recovery, switch from Low through Ultra and back to Low to check 0, 16, 16, 32 and 0 shaft steps. | `packages/3d/tests/engine/light-shafts-board.spec.ts` | "Station 6" |
| Walk through the Bay without calibration samples. Switch tiers to compare Hall lantern bloom and Pool terrace shadows. Cycle Mood at the pool to see height fog, colour grading, foam and refracted light. Check FXAA, temporal anti-aliasing and High occlusion with Less motion. | `packages/examples-3d/modern/tests/modern.spec.ts` | "Modern gallery ${backend}" |
| Drag to look and double tap to recenter | `packages/3d/tests/features/touch-look.spec.ts` | "CAM-31 touch look and recenter" |
| Keep the sprint field of view steady with Less motion | `packages/3d/tests/features/touch-look.spec.ts` | "CAM-32 Less motion during a sprint" |
| Slow stick and drag turns over visible aim targets | `packages/3d/tests/features/aim-help/aim.test.ts` | "CAM-34 stronger aim help takes longer to cross a target" |
| Follow the capsule with the shoulder camera | `packages/3d/tests/features/shoulder.spec.ts` | "CAM-26 walk the camera yard" |
| Walk past solid props without pulling in either camera | `packages/3d/tests/features/fade.spec.ts` | "RST-13 props fade without pulling in the camera and stop the capsule" |
| Fade a whole wall behind the orbit camera | `packages/3d/tests/features/fade.spec.ts` | "CAM-81 walk behind a fading wall" |
| Circle the capsule with the orbit camera | `packages/3d/tests/features/orbit.spec.ts` | "CAM-72 circle the capsule" |
| Turn with stick, drag and mouse look input | `packages/3d/tests/features/look-input/look.test.ts` | "only the stick eases and all three channels flip vertically" |
| Tune pointer smoothing and landing dip for each camera mode | `packages/3d/tests/features/camera-settings/settings.test.ts` | "format 4 gives each mode its own dip and pointer smoothing" |
| Keep shoulder tuning when upgrading a camera file | `packages/3d/tests/features/camera-settings/settings.test.ts` | "format 3 keeps box framing and moves shoulder dip tuning without changing the file" |
| Use the same camera settings in code and JSON | `packages/3d/tests/features/camera-settings/settings.test.ts` | "settings in code and JSON agree and nested fields default independently" |
| Walk a figure between retro light areas while walls keep their light | `packages/3d/tests/features/retro-light.spec.ts` | "BFY-26 BFY-29 BFY-32 retro rooms" |
| View the blockout on WebGL2 and WebGPU | `packages/3d/tests/features/blockout.spec.ts` | "3D-9 and 3D-10 blockout on" |
| Draw mesh and splat surfaces from one model | `packages/3d/tests/features/scene/surfaces.test.ts` | "one model draws both scene surfaces with owners in resolved order" |
| Follow a box with a hint as the camera moves | `packages/3d/tests/journeys/hint.spec.ts` | "3D-35 and 3D-36 the box moves under its marker and keeps its action behind the camera" |
| Load a scene file and replay the same game as a scene built in code | `packages/3d/tests/features/scene/scene.test.ts` | "3D-43 a recording made in code replays from either source" |
| Open the blockout and starter from the preview comment | `tests/scripts/preview.test.ts` | "3D-49 both 3D links lead to builds with relative imports" |
| Save and resume a waving figure | `packages/3d/tests/features/figure-read/play.test.ts` | "FIG-18 and FIG-19 hand crosses the switch and a mid-wave save continues identically" |
| [Import a BVH walk](../guides/characters.md#fit-a-walk-to-a-figure) | `packages/world-builder/tests/clip-import/play.test.ts` | "playClip3D plants each stance foot on both default figures" |
| Play rotation, scale and translation keys in a clip | `packages/3d/tests/features/clips/clips.test.ts` | "FIG-9 Wave follows the short arc, linear scale and stepped head keys" |
| Bake figures and keep unchanged files | `packages/tools/tests/features/commands/bake.test.ts` | "bake: command line writes once and leaves unchanged files alone" |
| Detect missing, outdated or edited splats | `packages/tools/tests/features/commands/bake.test.ts` | "BAKE-13 check detects missing, stale and edited output until rebaked" |
| On `/figure/`, compare bare figures and format 2 outfits as meshes and splats. | `packages/examples-3d/figure/tests/figure.spec.ts` | 'RST-68 figure controls and inspection on ' + backend |
| Check that the baked Wave covers the mesh at 88 pixels | `packages/3d/tests/journeys/baked-figure.spec.ts` | "BAKE-17 baked Wave covers the mesh on WebGL2 and WebGPU" |
| Replay foot plants, reaches, grips and head turns after a save | `packages/3d/tests/features/pose-solver/solver.test.ts` | "PHY-89 spring transitions, replay and JSON save preserve pose bits and hash" |
| Plant Watchman’s feet on a slope, reach and look at a box | `packages/examples-3d/pose/tests/reach.spec.ts` | 'PHY-91 plants both feet and reaches for the box on ' + backend |
| Compare 287 splats against the CPU raster in three box poses and check twelve independently posed cloth panels on both backends. | `packages/3d/tests/journeys/figure.spec.ts` | 'A-22a robot and twelve clothed figures on ' + backend |
| Draw the same animated figure as triangles or splats on both backends | `packages/3d/tests/journeys/figure.spec.ts` | 'FIG-23 to FIG-27 software ' + backend |
| Change looks on the next frame while keeping camera and game state | `packages/3d/tests/journeys/frame-pipeline.spec.ts` | 'RST-14 and RST-85 switch looks and read frame targets on ' + backend |
| Check that each late mesh has a hair and lash card shader on both backends | `packages/3d/tests/features/look/lamp-contract.test.ts` | "M4A.1m adds a card variant for every late mesh and leaves earlier programs intact" |
| [Turn two heads with solid locks, soft wisps and fitted lashes](../../packages/3d/README.md#blend-hair-over-an-outline) | `packages/3d/tests/features/figure-draw/hair-cards.spec.ts` | "orbits two layered heads and preserves the solid silhouette under wisps" |
| Blend a soft hair card over silhouette ink and hide it behind a wall | `packages/3d/tests/features/render-graph/late-cards.spec.ts` | "blends a soft card over ink without outlining it or drawing through a wall" |
| Keep the layers of each head in order as two owners exchange places | `packages/3d/tests/features/render-graph/late-cards.test.ts` | "two heads swap at each distance crossing and keep their own card order through a full turn" |
| Outline the near side of a sphere and add creases and region seams | `packages/3d/tests/features/shaders/outline.spec.ts` | "draws one line on the sphere, three cube creases and a flat region seam under every look" |
| Keep Modern High silhouettes dark through successive jittered frames | `packages/3d/tests/features/shaders/outline.spec.ts` | "Modern High keeps one pixel of dark ink after temporal resolve and bloom" |
| Let a lantern glow without making the sunlit wall glow | `packages/3d/tests/features/shaders/outline.spec.ts` | "bloom separates a white wall and a warm lantern, including hard thresholds" |
| Switch between the default pixel grid, plain lighting and a package look | `packages/3d/tests/journeys/look.spec.ts` | "3D-27 to 3D-32 looks agree on both backends" |

## 2D physics

| Journey | Test file | Test |
| --- | --- | --- |
| Drop three crates onto a tilemap and correct a late push | `packages/physics/tests/journeys/physics.spec.ts` | "a stack on a tilemap replays and rolls back to the Node hash" |
| Slide across a tile block boundary | `packages/physics/tests/features/physics-2d/tiles.test.ts` | "a box slides across forty tiles without a seam or a hop" |
| Place prefab bodies and characters at world coordinates and ignore distant planes | `packages/physics/tests/features/physics-2d/tiles.test.ts` | "the scene reads body2D, ignores far scenery and builds the same map from a file and a value" |
| Build colliders for a named plane without a scene | `packages/physics/tests/features/physics-2d/tiles.test.ts` | "a standalone tilemap collides even when its layer names a plane" |
| Explain why a saved world cannot load | `packages/physics/tests/features/physics-2d/world.test.ts` | "2D saves distinguish an unsupported format from damaged world data" |
| Ride a moving platform | `packages/physics/tests/features/physics-2d/world.test.ts` | "a position-driven platform carries a crate in 2D" |
| Clear two tiles with either steering model | `packages/physics/tests/features/characters/side.test.ts` | "default side-view jumps clear two 16-pixel tiles in both steering modes" |
| Reset a planar capsule after a jump | `packages/physics/tests/features/characters/side.test.ts` | "a planar reset leaves the platform and clears a buffered jump and steering" |
| Find ground and sensors | `packages/physics/tests/features/physics-2d/world.test.ts` | "pixel queries see enabled layers, ground tags, rotated shapes and sorted sensors" |

## 3D physics

| Journey | Test file | Test |
| --- | --- | --- |
| Settle a spring with adjustable bounce | `packages/core/tests/features/maths/spring.test.ts` | "PHY-27 spring settles, bounces and repeats bit for bit" |
| Read older body types in prefabs | `packages/physics/tests/features/bodies/position.test.ts` | "legacy prefab bodies and partial overrides upgrade before validation" |
| Ride a moving platform | `packages/physics/tests/features/bodies/position.test.ts` | "a position-driven platform carries a crate in 3D" |
| Hover over ramps and steps with a floating capsule | `packages/physics/tests/features/floating-capsule/hover.test.ts` | "PHY-31 slope follows the ramp and the nearest ray chooses the upper step" |
| Replay side-view and top-down movement | `packages/physics/tests/journeys/physics.spec.ts` | "side view and top down replay the same recorded runs as Node" |
| Ride a one-way platform and drop through | `packages/physics/tests/features/characters/side.test.ts` | "three rays carry a rider, then drop through the one-way lift on tick 30" |
| Reload a 3D capsule after editing its radius | `packages/physics/tests/features/characters/scene.test.ts` | "a floating radius edit rebuilds a 3D character with the same movement file" |
| Count strides and keep the remainder on rollback | `packages/physics/tests/features/characters/scene.test.ts` | "ticks and repeats each step after rollback" |
| Stop a pushed crate in zero gravity | `packages/physics/tests/features/characters/crates.test.ts` | "a top-down push ends at tick 36 and damping stops the crate within 240 more ticks" |
| Upgrade movement files while retaining authored settings | `packages/physics/tests/features/movement/policy.test.ts` | "format 1 keeps authored tuning, world gravity and the old jump, probe and landing rules" |
| Keep an idle capsule facing its assigned direction | `packages/physics/tests/features/movement/movement.test.ts` | "an idle capsule keeps its initial facing and a new facing after a turn settles" |
| Finish a turn after releasing the stick | `packages/physics/tests/features/movement/movement.test.ts` | "a one-tick reverse flick finishes turning after release" |
| Brake in the air immediately after leaving a ledge | `packages/physics/tests/features/movement/movement.test.ts` | "stick release three ticks beyond a ledge uses air brakes during steering grace" |
| Descend a staircase and land once after a drop | `packages/physics/tests/features/movement/movement.test.ts` | "walking and running down twelve stairs cause no landings, a metre drop lands once on contact" |
| Reset a spatial capsule at a checkpoint | `packages/physics/tests/features/movement/movement.test.ts` | "resetting a turning capsule clears jump, lean, velocity and landing history" |
| Replay capsule movement through a save and load | `packages/physics/tests/features/characters/scene.test.ts` | "second-order character hashes agree every tick and after a tick-300 restore" |
| Accelerate, sprint and steer a capsule | `packages/physics/tests/features/movement/movement.test.ts` | "PHY-36 accelerate, stop, sprint and steer in the air" |
| Follow a named scene character with the 3D camera rig | `packages/physics/tests/features/movement/camera-rig.test.ts` | "the rig follows capsule motion and bind-pose eyes through landing and restore" |
| Follow a capsule through landing and footfalls | `packages/physics/tests/features/movement/camera.test.ts` | "the camera follows the feet and sees impact speed only on the landing tick" |
| Blend the keeper's walk and plant its feet | `packages/sample-3d/tests/features/player/figure.test.ts` | "capsule figures blend planar speed, respect hip limits and skip their own body" |
| Steer at variable speed relative to the orbit camera | `tests/capsule-steering.test.ts` | "the capsule steers at half speed after an orbit turn and replays through a save" |
| Walk and jump with Keeper through the sector course | `packages/examples-3d/capsule/tests/replay.spec.ts` | "PHY-41 walk and jump by stick and replay the capsule course" |
| Walk through a 3D world and open its map | `packages/worlds/tests/journeys/world.spec.ts` | "PHY-79 walk the quay to the gate and open the harbour map" |
| Craft solid 3D pieces | `packages/worlds/tests/features/solid-parts/craft.test.ts` | "PHY-63 solid faces, hulls and decorative parts" |
| Brains in 3D follow the open harbour route | `packages/worlds/tests/journeys/world.spec.ts` | "PHY-56 a townsperson walks around the closed gate and through the open gate" |
| Route through a 3D gate | `packages/worlds/tests/features/world-questions/questions.test.ts` | "PHY-73 the quay route uses the paths search through the gate" |
| Travel from a 3D sector on the map | `packages/worlds/tests/features/round-trips/map.test.ts` | "PHY-77 map places are graph sectors and preserve travel" |
| Place prepared assets and list their uses | `packages/world-builder/tests/place.test.ts` | "place on slopes and protect walls and holes" |
| Drop crates and barrels with moving contact shadows and read the body count from Bodies: 6 to Bodies: 10 | `packages/examples-3d/physics/tests/physics.spec.ts` | "Cargo drop" |
| Bake shards only for breakable objects and remove stale records on opt-out | `packages/world-builder/tests/features/fracture/environment.test.ts` | "absent means equal bytes before and after a scene opts into fracture" |
| Break a partition, draw shards and debris, then restore the opening without replaying the break | `packages/worlds/tests/journeys/fracture.spec.ts` | "a live fracture draws capped shards and restores only the opening" |
| Detach a figure region, release held items once and restore the cap without replaying debris | `packages/worlds/tests/features/detach/mask.test.ts` | "a restored mask keeps the cap, hides mesh and cloud points and leaves loose bodies behind" |
| Compare 120 simulation ticks with and without presentation physics | `packages/worlds/tests/journeys/detach.spec.ts` | "detached regions match every headless tick across a save and load" |
| Drop a 12-bone ragdoll, save at tick 300 and compare all 600 ticks across runtimes | `packages/physics/tests/journeys/ragdoll.spec.ts` | "a 12-bone ragdoll matches all ten Node checkpoints before and after a load" |
| Watch the boxes fall and settle in the physics fixture | `packages/physics/tests/journeys/physics.spec.ts` | "falling boxes settle on the floor and keep their owners" |
| Return to a 3D checkpoint after a fall and walk through a door | `packages/worlds/tests/journeys/play.spec.ts` | "PHY-53 return to the checkpoint and walk through the door" |
| Replay every 3D area from a scene file or code | `packages/worlds/tests/features/world-play/replay.test.ts` | "PHY-52 saves at every area entry replay identically from JSON and code" |
| Hear footsteps and feel hard landings in 3D | `packages/worlds/tests/features/landing-feel/feel.test.ts` | "PHY-42 and PHY-50 landings scale sound and rumble while dust expires" |
| Choose which bodies and layers a cast can hit | `packages/physics/tests/features/queries/queries.test.ts` | "rays and balls hit the nearest solid surface by layer and body" |
| Find the sensors around a point | `packages/physics/tests/features/queries/queries.test.ts` | "areas list each containing sensor once in name order" |
| Ask the world what surface lies below after loading a save | `packages/physics/tests/features/queries/queries.test.ts` | "restoring keeps surface names and isolates the live snapshot from damaged or edited saves" |

## Game extensions

| Journey | Test file | Test |
| --- | --- | --- |
| See room labels, level places, discoveries and live markers | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "map markers share a drawing but only the Map tab has individual buttons" |
| Track the player on the same vector floor as the Map screen | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "the minimap tracks the player while the Map screen fits the same five paths" |
| Set a waypoint, follow the detour and return to the goal | `packages/shell/tests/journeys/wayfind.spec.ts` | "a waypoint leads around a wall and clearing it restores the tracked goal" |
| Reveal explored ground and keep navigation visible through fog | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "a walk reveals a masked wall while the player and navigation stay visible" |
| Switch the minimap between north up and player up | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "the Map chip turns the floor and marker around the player at four headings" |
| Validate floor pictures against world bounds | `packages/extensions/tests/features/maps/floors.test.ts` | "floor pictures need bounds or a source even without a map picture" |
| Choose a floor by height or id and keep its room labels | `packages/extensions/tests/features/maps/floors.test.ts` | "floor selection overrides height on sectors and authored pictures retain their rooms" |
| Save exploration separately for each pictured floor | `packages/extensions/tests/features/maps/floors.test.ts` | "picture-only floors save and read radius fog independently by authored id" |
| Resolve the level beneath a picture | `packages/extensions/tests/features/maps/floors.test.ts` | "a map picture keeps the current level when resolving automatic geometry for fog" |
| Keep markers visible at revealed cell edges | `packages/extensions/tests/features/maps/floors.test.ts` | "markers on the right and bottom edges of revealed cells remain visible" |
| Align markers on offset pictures in all three views | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "pictures and vectors align markers within half a pixel on the Map and both minimap headings" |
| Follow the player onto the bridge and back | `packages/shell/tests/journeys/wayfind.spec.ts` | "crossing the bridge follows player height and keeps the two fog masks separate" |
| Browse floors and return to the player | `packages/shell/tests/journeys/ui-v2-minimap.spec.ts` | "floor chips switch paths, pictures and rooms and Find me restores the player floor" |
| Draw holes and reuse paths between updates | `packages/extensions/tests/features/maps/drawing.test.ts` | "each floor caches at most five paths with closed subpaths for evenodd holes" |
| Follow a goal, open the minimap, filter places, pin a spot and confirm travel | `packages/shell/tests/journeys/wayfind.spec.ts` | "B46–B50 and B71 · Wayfinding in ${language}" |
| Unlock skills, reveal achievements, buy and craft while paused, then replay | `packages/shell/tests/journeys/market.spec.ts` | "B41–B45, B68, B77 and B80 · Skills, Stats and trading in ${language}" |
| Filter and use items, swap equipment and pick from the wheel | `packages/shell/tests/journeys/items.spec.ts` | "B36–B40 and B78 · Inventory, Equipment and Quick items ${play}" |
| Keep filters and item actions separate with large Spanish text | `packages/shell/tests/journeys/items.spec.ts` | "B40 · Spanish large type keeps the grid, card and gear controls apart" |
| Hide Quick items during replay | `packages/shell/tests/journeys/items.spec.ts` | "B37 · eight quick items have separate targets and disappear during replay" |
| Open Select, switch tabs and move through whole rows with touch, keys and a pad | `packages/shell/tests/journeys/extensions.spec.ts` | "V-1 · Select controls, focus and whole rows in ${language} at size ${textSize}" |
| Keep counted notices clear of the player | `packages/shell/tests/features/parts/room.test.ts` | "B76 · the top lane gives way to a side, never below the player" |
| Pause a blocked notice and retain stale items in the log | `packages/shell/tests/features/parts/parts.test.ts` | "B34 and B76 · counts restart, blocked time is free and stale items stay in the log" |
| Hold controls while commands still run | `packages/core/tests/features/game/holds.test.ts` | "A hold hides controls from gameplay and drawing while commands and recordings keep the originals" |
| Resume a choice from a save and replay the conversation | `packages/extensions/tests/features/talk/talk.test.ts` | "A choice and its closing command survive save, load and replay with raw controls" |
| Correct a late choice online | `packages/extensions/tests/features/talk/talk.test.ts` | "Late talk commands converge to the on-time confirmed hash" |
| Wait for an external goal after loading | `packages/extensions/tests/features/director/director.test.ts` | "a goal-only beat waits across saves until the player completes its goal" |
| Resume the river mission with the same final hash | `packages/extensions/tests/journeys/director.spec.ts` | "the river mission returns home with the same hash after loading" |
| Replay phase changes when input arrives late | `packages/extensions/tests/features/director/director.test.ts` | "late input rolls back the phase and the seen list to the same result as straight play" |
| Share a schedule across brains | `packages/extensions/tests/features/director/director.test.ts` | "a sequence requests the phase, and mission goals and shared schedules use the same facts" |
| Inspect each failed condition | `packages/core/tests/features/rules/branches.test.ts` | "a failed rule traces later conditions and every member of nested groups" |
| Hold a pacing band and rest after a peak | `packages/extensions/tests/features/director/pacing-music.test.ts` | "a band holds across crossings and peak rest suppresses hits even after a load" |
| Roll back pacing after late input | `packages/extensions/tests/features/director/pacing-music.test.ts` | "a late hit rolls back tension, band actions and rest to straight play" |
| Hear phase music before a saved request | `packages/extensions/tests/features/director/pacing-music.test.ts` | "the nearest phase wins until it releases the saved request and its layer gains" |
| [Mix stems on one clock](../examples/sound-stems.json) | `packages/extensions/tests/journeys/tempo.spec.ts` | "two stems cancel sample for sample over a minute and follow a changing quality" |
| [Change clips](../examples/sound-interactive.json) or [music states](../examples/music-tempo.json) on a bar | `packages/extensions/tests/journeys/tempo.spec.ts` | "interactive sounds and music cut on the next bar with one stinger" |
| Keep the original bar when reversing a fade | `packages/extensions/tests/journeys/tempo.spec.ts` | "reversing a crossfade or stop keeps the next bar on the original clock" |
| Place an interactive stinger at the sound source | `packages/extensions/tests/journeys/tempo.spec.ts` | "an interactive stinger follows the volume, distance and pan of its request" |
| Crossfade every stem at a playlist seam | `packages/extensions/tests/journeys/tempo.spec.ts` | "all synchronized stems crossfade at each playlist loop seam" |
| Limit the fade for unequal stems | `packages/core/tests/features/audio/sources.test.ts` | "the shortest incoming stem limits both the next crossfade and the loop overlap" |
| Change clips at the end of a crossfaded loop | `packages/extensions/tests/journeys/tempo.spec.ts` | "an end transition lands on the third crossfaded playlist boundary" |
| Crossfade and resume music in a sequence | `packages/extensions/tests/journeys/director.spec.ts` | "a director sequence crossfades layers and resumes the previous music state at its audio offset" |
| Check music and pacing references | `packages/tools/tests/features/check/director.test.ts` | "check locates missing music states, sounds and numeric qualities in phases, bands and calls" |
| Check mission and schedule references | `packages/tools/tests/features/check/director.test.ts` | "check reports unknown ranges inside groups, goals, sequences, schedules and phase requests" |
| Skip dialogue and rule effects while keeping goal changes | `packages/extensions/tests/features/sequences/director.test.ts` | "skipped rule and dialogue actions update goals without playing sound or effects" |
| Flicker a nested lamp before it goes dark | `packages/3d/tests/features/camera/rig.test.ts` | "a nested lamp flickers before switching off and lights immediately when switching on" |
| Resume a scene from a surviving checkpoint | `packages/extensions/tests/features/sequences/director.test.ts` | "a missing saved step resumes at its checkpoint or at the beginning" |
| Keep a protected choice open while Skip is held | `packages/extensions/tests/journeys/director.spec.ts` | "a held skip cannot answer a protected question before or after loading" |
| Replay legacy cutscenes using the camera rig | `packages/3d/tests/features/camera/rig.test.ts` | "the six legacy calls replay the A-26 requests pose for pose" |
| Return the 2D camera to play | `packages/2d/tests/camera.test.ts` | "a 2D sequence releases its shot with a cut at the end" |
| Save a ferry crossing mid-step and replay it | `packages/extensions/tests/features/sequences/sequences.test.ts` | "C21 save every tick and replay the ferry to the same hash" |
| Read goals, discoveries, dialogue and live controls | `packages/shell/tests/journeys/journal.spec.ts` | "C58–C65 C88 C92 C95 C103 Journal and live tips" |
| Read a tip after a hold and wait for space | `packages/shell/tests/journeys/journal.spec.ts` | "C65 C93 A held tip waits for space and speaks only once" |
| Keep a notice legible beside the current tip | `packages/shell/tests/journeys/journal.spec.ts` | "C92 C97 Notice beside the prompt at contrast" |
| Watch a replay without tips | `packages/shell/tests/journeys/journal.spec.ts` | "C65 Replaying the same round shows no tip" |
| Choose difficulty and toggle a single action | `packages/shell/tests/journeys/difficulty.spec.ts` | "C66 C68 C87 remembered difficulty and individual switches" |
| Keep a save’s difficulty and replay the remembered pick | `packages/shell/tests/journeys/difficulty.spec.ts` | "C66 C87 a load keeps its level and replay follows recorded commands" |
| Read locked online difficulty rows | `packages/shell/tests/journeys/difficulty.spec.ts` | "C67 online rows explain the lock and ignore presses" |
| Swap a couch colour and toggle player two’s action | `packages/shell/tests/journeys/difficulty.spec.ts` | "C89 C87 C68 couch colour and player two tap" |
| Finish credits, play two cycles and read marked saves | `packages/shell/tests/journeys/difficulty.spec.ts` | "C69 C70 C98 win, credits and marked saves" |
| Open an empty Journal without Tips | `packages/shell/tests/journeys/journal.spec.ts` | "C58 C103 Empty Journal omits Tips" |
| Find a shell once and count discoveries | `packages/extensions/tests/features/journal/story.test.ts` | "C30 C37 code-only finds issue one notice and stay in file order" |
| Keep tips seen after loading a save | `packages/extensions/tests/features/journal/story.test.ts` | "C31 C37 one tip per save across rules and players" |
| Change difficulty in a recorded game | `packages/extensions/tests/features/journal/story.test.ts` | "C33 replay and mid-play load keep the difficulty change on the same tick" |
| Apply a late difficulty command online | `packages/extensions/tests/features/journal/story.test.ts` | "C33 late difficulty.set converges to the on-time confirmed hash" |
| Skip the crossing without losing the ticket or dialogue | `packages/extensions/tests/features/sequences/sequences.test.ts` | "C25 skip at every ferry tick leaves the same facts, items, log and places" |
| Turn at a corner without changing arrival time | `packages/worlds/tests/features/walker-3d/walker.test.ts` | "CUT-20 a bend changes edge speed and arrival faces from the start" |
| Walk a sequence's `move` in a 3D world | `packages/worlds/tests/features/walker-3d/walker.test.ts` | "CUT-20 a move climbs a ramp in 241 ticks" |
| Check camera steps in a sequence | `packages/tools/tests/features/check/sequences.test.ts` | "CUT-3 check camera steps in a sequence" |
| Check the extension needed for a gift | `packages/tools/tests/features/check/sequences.test.ts` | "A give step needs items listed" |
| Resume online while the second player holds a button | `packages/shell/tests/features/online-port/holds.test.ts` | "A second player’s held button survives a recovery frame through both wire schemas" |
| Draw an extension during play and open its tab and screen | `packages/shell/tests/journeys/extensions.spec.ts` | "E24 · an extension draws a HUD piece, overlay, Select tab and game screen" |
| Replay a trip recorded before the move | `packages/extensions/tests/features/maps/baseline.test.ts` | "E11: the trip recorded on 466e9a72 replays unchanged" |
| Check an extension name and its line | `packages/tools/tests/features/check/extensions.test.ts` | "E15: suggest the extension by name" |
| Refuse unsafe checkpoints when the game opts in | `packages/shell/tests/features/retry-point/retry.test.ts` | "E14: Retry respects the game autosave hook and always rejects outcomes" |
| Locate unlisted features in game files | `packages/tools/tests/features/check/extensions.test.ts` | "E16: name the missing extension at the reference" |
| Check games without an extension installation | `packages/tools/tests/features/check/extensions.test.ts` | "E17: only games listing extensions require the package" |
| Inspect a listed extension’s schema | `packages/tools/tests/features/check/extensions.test.ts` | "E19: content returns the extension schema" |
| Load a game without opting into any extensions | `packages/core/tests/features/manifest/manifest.test.ts` | "E5: a game without extensions loads an empty list" |
| Find a missing, repeated or unlisted extension before loading files | `packages/core/tests/features/extensions/extensions.test.ts` | "E6: mismatched extensions point to the name or list before reading content" |
| Check extension content as it changes | `packages/core/tests/features/extensions/extensions.test.ts` | "extension schemas and every link check run on load and live edits" |

## Screen settings in the game manifest

| Journey | Test file | Test |
| --- | --- | --- |
| Load a game with the default screen settings | `packages/core/tests/features/content/load.test.ts` | "G47: a game with no screen settings loads both orientations and optional full screen" |
| Find invalid screen settings before play | `packages/tools/tests/features/check/home-screen.test.ts` | "G47: check names both invalid screen settings with their lines and choices" |
| Check the unchanged starter | `packages/tools/tests/features/check/home-screen.test.ts` | "G48: the starter needs no Home Screen files" |
| Add the Home Screen tags and web manifest | `packages/tools/tests/features/check/home-screen.test.ts` | "G48: check gives the missing Home Screen lines for either setting" |
| Remove the Home Screen setup after dropping both settings | `packages/tools/tests/features/check/home-screen.test.ts` | "G48: check points to each leftover tag and file when both settings go" |
| Match the web manifest to the game | `packages/tools/tests/features/check/home-screen.test.ts` | "G48: check locates mismatched orientation and display with replacements" |
| Require full screen with an external controls strip | `packages/shell/tests/journeys/full-gate.spec.ts` | "G54 · the outside strip shares the full-screen target" |
| Return to the menu after leaving full screen | `packages/shell/tests/journeys/full-gate.spec.ts` | "G55 · leaving over a menu restores the menu" |
| Offer the Home Screen tip after the startup warnings | `packages/shell/tests/journeys/full-gate.spec.ts` | "G56 G60 · iPhone Safari asks last and only once" |
| Play after a refused request | `packages/shell/tests/journeys/full-gate.spec.ts` | "G57 · refused gamepad entry continues for the visit" |
| Keep the other player moving under a full-screen card | `packages/shell/tests/journeys/online.spec.ts` | "O11 and O15 · two browsers share a room and replay a confirmed match" |
| Pause replay and cancel filming on exit | `packages/shell/tests/journeys/save-replay.spec.ts` | "G59 · leaving full screen pauses a replay and cancels a video without a download" |
| Skip the gate during development | `packages/shell/tests/journeys/live-content.spec.ts` | "G60 · development skips required full screen with one note" |

## Stats, maps and directional feedback

| Journey | Test file | Test |
| --- | --- | --- |
| Earn an achievement once per save | `packages/extensions/tests/features/stats/stats.test.ts` | "B19: earning an achievement sets its flag and sends one notice per save" |
| Read stat counts from qualities and items | `packages/extensions/tests/features/stats/stats.test.ts` | "B20: counts read one fact and leave state paths for the shell" |
| Pick a map from the level or the HUD | `packages/extensions/tests/features/maps/resolve.test.ts` | "an explicit map beats the level map and a picture beats its source" |
| Resolve automatic drawings in priority order | `packages/extensions/tests/features/maps/resolve.test.ts` | "automatic maps use the first available kind before trying a level id" |
| Report ambiguous minimap sources | `packages/extensions/tests/features/maps/resolve.test.ts` | "an exact level id breaks ties and ambiguity stops the search" |
| Bake level drawings without changing SVG paths | `packages/tools/tests/features/commands/map-bake.test.ts` | "map bake: command line preserves the SVG paths of all four vector sources" |
| Bake navigation floors for one map | `packages/tools/tests/features/commands/map-bake.test.ts` | "map bake: MCP bakes one navigation mesh and skips identical files" |
| Detect missing maps extension exports | `packages/tools/tests/features/commands/map-bake.test.ts` | "map bake: reports an incomplete maps extension before reading the project" |
| Check a baked map before loading | `packages/extensions/tests/features/maps/format.test.ts` | "baked geometry checks world units, loops, doors and floor bands" |
| Upgrade old maps without changing travel | `packages/extensions/tests/features/maps/format.test.ts` | "the two older map formats separate drawing from routes and keep the original data" |
| Select a floor by player height | `packages/extensions/tests/map-geometry/floors.test.ts` | "floorAt includes the lower boundary and falls back to the end floors" |
| Map a split-level dock under a roof | `packages/extensions/tests/map-geometry/floors.test.ts` | "a split-level dock shares the bay floor and leaves the roof wall intact" |
| Leave wall gaps for walkable openings | `packages/extensions/tests/map-geometry/floors.test.ts` | "only open and step passages cut the shared wall of a split level" |
| Map the perimeter of each navigation floor | `packages/extensions/tests/map-geometry/floors.test.ts` | "the baked mesh keeps the same perimeter on both storeys and omits the interior seam" |
| Discover a place and keep it through a load | `packages/extensions/tests/features/maps/maps.test.ts` | "B21: discovery includes the reach boundary and survives a save and load" |
| Free a full map’s pin slot | `packages/extensions/tests/features/maps/maps.test.ts` | "B22: eight rounded pins fill a map and removing one frees its slot" |
| Reveal places from rules and edit pins with commands | `packages/extensions/tests/features/maps/maps.test.ts` | "only a rule can reveal a place while a player may add and remove pins" |
| Refuse travel while dead, blocked or changing levels | `packages/extensions/tests/features/maps/maps.test.ts` | "B23: travel requires discovery, open conditions, life and an idle level queue" |
| Replay a trip and correct late travel input | `packages/extensions/tests/features/maps/maps.test.ts` | "B23: a recorded trip changes levels and a late command reaches the same confirmed hash" |
| Check graph ids and destination doors at registration | `packages/extensions/tests/features/maps/maps.test.ts` | "B24: map registration rejects missing graph places and doors" |
| Locate bad map coordinates and doors | `packages/tools/tests/features/check/paths.test.ts` | "B24: check locates a place beyond the grid and a missing arrival door" |
| Locate ambiguous stats and missing items | `packages/tools/tests/features/check/paths.test.ts` | "B20: check locates conflicting count sources and unknown items" |
| Validate map and achievement action targets | `packages/tools/tests/features/check/paths.test.ts` | "check matches stats and map actions against their listed files" |
| Drain markers and the listener outside the state hash | `packages/core/tests/features/audio/position.test.ts` | "B24: markers and the listener leave the hash unchanged and drain once" |
| Place sounds by distance and side | `packages/core/tests/features/audio/position.test.ts` | "B25: sound pans to the view edges and falls linearly from near to far" |
| Point a hit flash at the attacker and sound a defeat | `packages/extensions/tests/features/life/position.test.ts` | "a directional rule hit flashes from the attacker and a defeat sounds at the target" |
| Measure left and centre sound levels in a browser | `packages/core/tests/features/audio/audio.spec.ts` | "B26: the left edge favours the left channel and an unplaced sound is centred" |
| Stopping a video export between audio frames cancels the file | `packages/shell/tests/features/film/film.test.ts` | "Stop between audio buffers cancels the export" |
| Decode both centred sounds at their own times in a saved replay video | `packages/shell/tests/journeys/save-replay.spec.ts` | "B27: a round replays to its hash and both placed sounds are centred in its saved video" |
| Weight the four edges by hit direction | `packages/shell/tests/features/edge-pointer/edge-pointer.test.ts` | "B28: a left hit lights only the left side and an unknown direction lights every side" |
| Point to an offscreen place from the safe edge | `packages/shell/tests/features/edge-pointer/edge-pointer.test.ts` | "B28: a marker stays inside or meets the safe edge along its direction" |
| Keep the hit direction visible with reduced motion | `packages/shell/tests/journeys/feel.spec.ts` | "directional hit and still arc" |
| Keep diagonal and ahead cues on their bearings | `packages/shell/tests/features/sound-marks/ring.test.ts` | "B74: diagonal and ahead marks keep their bearings and both wings" |
| Share wing space with a nearby danger | `packages/shell/tests/features/sound-marks/ring.test.ts` | "B75: danger takes the first share of a 30 degree span" |
| Hide marks behind Select and keep the hit edge visible | `packages/shell/tests/journeys/feel.spec.ts` | "B74: Select hides marks while the edge remains above the frame" |
| Group nearby sounds and show a danger icon | `packages/shell/tests/journeys/feel.spec.ts` | "marked sounds share a ring and keep danger ink" |
| Keep wings and tags when making room for a notice | `packages/shell/tests/features/sound-marks/ring.test.ts` | "B82: a smaller ring preserves wings and tags" |
| Load optional art without holding up play | `packages/shell/tests/journeys/loading-tip.spec.ts` | "loading art is optional behind the tip" |
| Choose a loading picture by level, episode and page | `packages/shell/tests/features/loading-art/loading-art.test.ts` | "B29: loading art prefers the saved level, the episode, the page, then nothing" |

## Menu commands and pause holders

| Journey | Test file | Test |
| --- | --- | --- |
| Replay a recorded purchase | `packages/core/tests/features/commands/commands.test.ts` | "B1: a recording replays the same purchases and detects a missing command" |
| Apply held commands once and record them on the next tick | `packages/core/tests/features/commands/commands.test.ts` | "B2: held commands precede new presses and run once with no online cap" |
| Discard pending presses on load or restart | `packages/core/tests/features/commands/commands.test.ts` | "B3: loading and starting over discard commands and any mark on a previous input" |
| Reject unregistered, private and malformed actions | `packages/core/tests/features/commands/commands.test.ts` | "B4: only registered player actions with matching values can change memory" |
| Correct a late purchase without predicting another | `packages/core/tests/features/commands/commands.test.ts` | "B5: a late purchase corrects both peers without repeating in predictions" |
| Combine repeated notices without changing the game hash | `packages/core/tests/features/commands/commands.test.ts` | "B7: code and JSON notices combine counts outside the game hash" |
| Step through a debug hold only after play starts and other holds end | `packages/shell/tests/features/game-port/port.test.ts` | "B8 and B61: only a lone debug hold permits one step after the first press" |
| Lower the music until the last hold ends | `packages/shell/tests/features/game-port/port.test.ts` | "B64: music follows both the view and the last holder" |
| Mark a local game unsaved after a menu purchase | `packages/shell/tests/features/game-port/port.test.ts` | "B63: a held local purchase changes the selected memory and marks play unsaved before any tick" |
| Send up to four queued commands per input | `packages/shell/tests/features/game-port/port.test.ts` | "a fifth command waits a tick while a held feed suppresses gameplay controls" |
| Apply the first controller to the assigned room slot | `packages/shell/tests/features/game-port/port.test.ts` | "the joining player can open Select and send commands with a single local input" |
| Keep a notice’s icon, count and fills across a correction | `packages/shell/tests/features/game-port/port.test.ts` | "B62: local and corrected online notices reach the page once with every field" |
| Load the game's Select file | `packages/shell/tests/features/game-port/port.test.ts` | "B65: the page loads a Select file through the same kinds as check" |
| Validate commands on both sides of the room connection | `packages/shell/tests/features/online-port/port.test.ts` | "B6: relay and shell accept at most four bounded flat commands in both directions" |
| Keep online play running and release the grid when the last copy is dropped | `packages/shell/tests/journeys/held-online.spec.ts` | "an online Select hold idles one player while the peer keeps moving" |
| Accept Select files at their listed paths | `packages/tools/tests/features/check/layout.test.ts` | "B65: check accepts a listed Select in screens and in content" |
| Explain how to fix a zero notice count | `packages/tools/tests/features/check/rules.test.ts` | "B7: check names the file and line of a zero notice count and suggests a positive count" |
| Renew a looping sound mark while it is audible | `packages/core/tests/features/audio/audio.spec.ts` | "B66: a looping marked sound renews its mark on each audible tick without restarting" |
| Arrive without searching again when a blocker changes on the final step | `packages/extensions/tests/features/paths/walk.test.ts` | "a blocker change mid-step does not search from the goal to itself" |

## Items, equipment, skills and trade

| Journey | Test file | Test |
| --- | --- | --- |
| Limit an item stack and refuse an oversized withdrawal | `packages/extensions/tests/features/items/stack.test.ts` | "B10: a stack accepts only the remaining space and taking too many changes nothing" |
| Use a consumable or equip a tool | `packages/extensions/tests/features/items/items.test.ts` | "B11: using a held apple fires once and spends one, a tool equips and a coin does nothing" |
| Preview a swap and remove worn gear | `packages/extensions/tests/features/items/items.test.ts` | "B12: the stat preview matches the swap and removing the last copy restores base stats" |
| Find and fix an invalid item | `packages/tools/tests/features/check/inventory.test.ts` | "B13: check locates duplicate items, an unknown slot and a zero stack with fixes" |
| Load a save with equipment, learned skills and limited stock | `packages/extensions/tests/features/trade/replay.test.ts` | "B13: a mid-play save restores gear, skill costs and sold stock and ends at the replay hash" |
| Unlock a skill after learning its prerequisites | `packages/extensions/tests/features/skills/skills.test.ts` | "B14: only an open skill can spend points and fire its trigger once" |
| Find circular prerequisites and overlapping skills | `packages/tools/tests/features/check/inventory.test.ts` | "B15: check names both skills in a cycle and in a shared cell" |
| Buy only when the entire purchase fits | `packages/extensions/tests/features/trade/trade.test.ts` | "B16: purchases require access, money, stock and room for the whole order" |
| Sell items for the full price | `packages/extensions/tests/features/trade/trade.test.ts` | "a sale pays for every item or leaves both counts untouched" |
| Craft an item from several ingredients | `packages/extensions/tests/features/trade/trade.test.ts` | "B17: crafting checks every ingredient and output space before taking anything" |
| Open a shop in live play only | `packages/extensions/tests/features/trade/trade.test.ts` | "B18: a screen request keeps the hash and replay passes no screen on" |
| Correct late menu commands in an online match | `packages/extensions/tests/features/trade/replay.test.ts` | "late trade, equipment and skill commands converge to the on-time confirmed hash" |
| Check the items, words and pictures used across files | `packages/tools/tests/features/check/inventory.test.ts` | "check resolves points, money, ingredients, messages and icons across files" |
| Find a rule action that names a missing item, skill or recipe | `packages/tools/tests/features/check/inventory.test.ts` | "check verifies framework action names, positive counts and targets within the selected file" |

## Game pieces

| Journey | Test file | Test |
| --- | --- | --- |
| Show a HUD item on an event without moving the play area | `packages/shell/tests/journeys/hud-show.spec.ts` | "H11 H13 H14: peek keeps the HUD box and name" |
| Save the same HUD twice and return to the replay | `packages/shell/tests/journeys/film-layer.spec.ts` | "H18 H19 H20: two videos paint the same HUD on every tick and restore the replay" |
| Check HUD event names and totals | `packages/tools/tests/features/check/hud-count.test.ts` | "H4: low needs a total and the closest event comes from the listed catalog" |
| Show a HUD word in the player’s language | `packages/shell/tests/journeys/hud-words.spec.ts` | "G15 G16 G19 G21: the HUD and title change language without changing the state hash" |
| Fill a HUD word’s gaps | `packages/shell/tests/journeys/hud-words.spec.ts` | "G15 G16 G19 G21: the HUD and title change language without changing the state hash" |
| Name the game in the player’s language on the top bar | `packages/shell/tests/journeys/hud-words.spec.ts` | "G15 G16 G19 G21: the HUD and title change language without changing the state hash" |
| Make room for a changing goal | `packages/shell/tests/journeys/hud-words.spec.ts` | "G17 G19: a goal appears, changes once and widens beside the score" |
| Keep both lines of a translated instruction clear of the stats and Pause | `packages/shell/tests/journeys/hud-words.spec.ts` | "G20: Spanish goal clears Pause at contrast ${contrast} palette ${palette}" |
| Check a HUD word in every language | `packages/tools/tests/features/check/hud-count.test.ts` | "G18: check each HUD choice in every listed language at its own line" |
| Ask to turn the device | `packages/shell/tests/journeys/turn.spec.ts` | "G50 · turning restores menu focus and holds play for sixty frames" |
| Lock the way where the browser allows | `packages/shell/tests/journeys/turn.spec.ts` | "G51 · full screen locks once, unlocks on exit and falls back after refusal" |
| Fit the still phone and translated words | `packages/shell/tests/journeys/turn.spec.ts` | "G52 · still phone and Bigger text 2 fit" |
| Play as held for this visit | `packages/shell/tests/journeys/turn.spec.ts` | "G53 · dismiss before startup" |
| Keep the other player playing during a turn | `packages/shell/tests/journeys/online.spec.ts` | "two browsers share a room and replay a confirmed match" |
| Pause a replay and discard a video on turning | `packages/shell/tests/journeys/save-replay.spec.ts` | "G59 · turning pauses a replay and cancels a video without a download" |
| Save the whole screen or the game alone | `packages/shell/tests/journeys/film-layer.spec.ts` | "G32, G33, G40–G42: a portrait picture includes the edges and counter, Game only persists and grows sharp pixels" |
| Save a picture without moving the replay | `packages/shell/tests/journeys/film-layer.spec.ts` | "G31, G38, G45: the saved Spanish frame matches the replay above the bar" |
| Grow a pixel-art game's saved file | `packages/shell/tests/features/film/shown.test.ts` | "G41: pixel art grows in whole steps, capped at 1920, and only video crops odd sizes" |
| Show each tick’s HUD, signs, captions and effects in a saved video | `packages/shell/tests/journeys/film-layer.spec.ts` | "G34–G36, G39, G41, G43, G46: each filmed tick has its own HUD and effects, even across a hidden tab" |
| Save identical frames even when the replay is paused during camera shake | `packages/shell/tests/journeys/film-layer.spec.ts` | "G37, G39: a live hit leaves no trace on the next film, and Stop restores the earlier sign and death" |
| Stay silent while a file is made | `packages/shell/tests/features/film/shown.test.ts` | "G36, G37, G39: tick waits, silent cues and the original sign, fade and death survive two exports" |
| Read the uncovered part of the screen | `packages/2d/tests/features/stage/stage.spec.ts` | "G7: without a shell the view is whole, and a kept box rounds inward and clips again on fit" |
| Touch actions stay in fixed slots, cycle in pairs or singly on short screens and keep the uncovered view stable in and out of reach | `packages/shell/tests/journeys/action-hints.spec.ts` | "G9–G14: fixed touch slots and clear view" |
| Keep clear of bigger controls | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G5: bigger controls leave less room upright and sideways" |
| Keep clear of moved controls | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G4: moving the stick to the bottom middle changes the clear rectangle" |
| Keep the play area stable under menus | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: pause and resume keep the last measured play area" |
| Clear the previous HUD when play has none | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: resuming into play without a HUD gives the same area as starting there" |
| Keep clear of chips when the screen turns with a red bar | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: a red temporary bar allows the HUD to be measured on rotation and remount" |
| Change HUDs directly during play | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: switching between two play HUDs replaces the measured band in both directions" |
| Clear the band immediately in bare play | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: switching directly to bare play drops the HUD and its band immediately" |
| Track standing chips while a bar stays red | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: while a red bar shows" |
| Keep one band for the HUD's top row | `packages/shell/tests/journeys/uncovered-view.spec.ts` | "G6: one top band stays still on the first row and moves once for a second row" |
| Count a quick second press made between two ticks | `packages/core/tests/features/input/quick-press.test.ts` | "a held key let go and tapped again before the next read is a second press" |
| Limit a stick to one axis before choosing an input | `packages/core/tests/features/input/axis.test.ts` | "G22: off-axis drift lets a held key, a scroll and the d-pad through" |
| Replay a stick with one axis | `packages/core/tests/features/input/axis.test.ts` | "G23: a horizontal stick records only sideways pushes from every source and replays to the same hash" |
| Check stick keys on actions, players and layouts | `packages/core/tests/features/input/axis-schema.test.ts` | "G24: each wrong key count and axis has a file, line and fix" |
| Keep the two relevant keys and reset a swap by keys or pad in Most contrast | `packages/shell/tests/journeys/remap-extras.spec.ts` | "G25 G26 G28: swap and reset a horizontal stick in Most contrast" |
| Show the stick axis in six languages | `packages/shell/tests/features/remap/stick-label.test.ts` | "G26: stick labels in" |
| Follow the thumb on one axis and keep the four-way ring | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "G26 G27 G29: stick ring, legend and keys" |
| Drain feedback once without changing replay hashes | `packages/core/tests/features/haptics/feedback.test.ts` | "A1: a step hands over feedback once and replays to the same hash without it" |
| Correct an online tick twice without repeating a shake | `packages/core/tests/features/rollback/effects.test.ts` | "A2: two corrections simulate tick 3 three times and present its single shake once" |
| Replay effects without vibration or feedback on seek | `packages/shell/tests/features/round/feedback.test.ts` | "A3: replay keeps visual feedback, drops rumble and stays silent on seeks and close" |
| Drop requests on hidden pages | `packages/shell/tests/features/round/feedback.test.ts` | "the frame sends feedback to bus listeners once and discards hidden requests" |
| Request rumble from a rule | `packages/core/tests/features/rules/manager.test.ts` | "A4: a rumble rule fires once from code and JSON with the same hash" |
| Check a rumble rule before play | `packages/tools/tests/features/check/rules.test.ts` | "A4: check points to rumble strength and gives its limit and fix" |
| Find mistakes in framework actions | `packages/tools/tests/features/check/rules.test.ts` | "A5: check names a misspelt action, a bad destination and a missing door with the line and fix" |
| Check conditions without firing a rule | `packages/core/tests/features/rules/manager.test.ts` | "A5: registered params reject the whole batch before firing and test only reads conditions" |
| Offer a faced target first | `packages/core/tests/features/reach/reach.test.ts` | "A6: facing includes 45 degrees, then distance and lower id decide" |
| Keep a target steady | `packages/core/tests/features/reach/reach.test.ts` | "A6: walking between targets holds for 12 ticks unless the choice leaves reach" |
| Pull a nearby pickup into reach | `packages/core/tests/features/reach/reach.test.ts` | "A7: a pickup is taken on the same tick in play, replay and after loading mid-pull" |
| Ignore hits for one second | `packages/extensions/tests/features/life/life.test.ts` | "A8: hits change neither health nor feedback during safety and land at tick 60" |
| Recover health between hits | `packages/extensions/tests/features/life/life.test.ts` | "A9: healing waits 180 ticks after each hit and adds one every 60 ticks up to full" |
| Respawn with full health | `packages/extensions/tests/features/life/life.test.ts` | "A10: a fatal hit counts once and respawns once after 150 ticks with safety" |
| Resume a death countdown from a save | `packages/extensions/tests/features/life/life.test.ts` | "A10: a save during death and a replay give the same respawn tick" |
| Queue a respawn during a door fade | `packages/extensions/tests/features/levels/levels.test.ts` | "A11: swap at +21, finish at +42 and run urgent changes first in request order" |
| Wait a second before using another door | `packages/extensions/tests/features/levels/levels.test.ts` | "A12: a door stays shut through the fade and until doneAt plus 60" |
| New Game+ starts from a final win and keeps the cycle across reloads | `packages/shell/tests/features/play/session.test.ts` | "New Game+ saves before the first tick and advances the finished cycle after reload" |
| A recording includes the New Game+ start | `packages/core/tests/features/plays/plays.test.ts` | "New Game+ replays from a copy of its kept items and cycle" |
| Check a New Game+ screen for a missing destination | `packages/tools/tests/features/check/plus.test.ts` | "check names the missing New Game+ destination and its fix" |
| Save a checkpoint and a completed level change | `packages/shell/tests/features/play/session.test.ts` | "A13: Use saves the lamp immediately, a door saves at completion and a dead player cannot autosave" |
| Replay a death without reading a save | `packages/extensions/tests/features/levels/levels.test.ts` | "A14: a door, checkpoint, death and urgent respawn replay with empty saves" |
| Retry twice by touch, keys and gamepad | `packages/shell/tests/journeys/saves.spec.ts` | "Try again keeps the star and saves each loss at the checkpoint" |
| Retry from a manually loaded game | `packages/shell/tests/features/play/session.test.ts` | "A15: Retry falls back to the loaded slot, then uses its own Autosave and forgets it on New game" |
| Read signs once or on every visit | `packages/extensions/tests/features/levels/levels.test.ts` | "A16: a once sign survives save and load and an always sign repeats only on reentry" |
| Check linked doors | `packages/tools/tests/features/check/places.test.ts` | "check follows door links between rooms and points to the bad destination or arrival" |
| Choose a branch and finish without a side goal | `packages/extensions/tests/features/goals/goals.test.ts` | "A17: completing a branch closes its rival and the optional goal cannot block the final goal" |
| Load a saved goal chain | `packages/extensions/tests/features/goals/goals.test.ts` | "A18: goals completed by rules retain their statuses and hash through a mid-chain save and replay" |
| Find a cycle in goal prerequisites | `packages/tools/tests/features/check/town.test.ts` | "A18: check names the goal, file, line and fix for a cycle through needsAny and needs" |
| Follow a daily schedule | `packages/extensions/tests/features/brains/brains.test.ts` | "A19: the baker follows the schedule every hour across midnight" |
| Keep a running want until another leads by 11 | `packages/extensions/tests/features/brains/brains.test.ts` | "A19: a lead of 10 keeps the running want and 11 switches, with file order breaking ties" |
| React to a nearby player after a theft | `packages/extensions/tests/features/brains/brains.test.ts` | "A20: the remembered theft and squared three-step reach trigger scolding on the next tick" |
| Resume a sequence and restart after an interruption | `packages/extensions/tests/features/brains/brains.test.ts` | "A21: a sequence resumes its running child and restarts from the root after a switch" |
| Replay two townsfolk for 600 ticks | `packages/extensions/tests/features/brains/brains.test.ts` | "A21: two townsfolk replay 600 ticks and resume a saved wait with the same hash" |
| Play only the longest phone buzz in a visible frame with Buzz on | `packages/shell/tests/features/rumble/phone.test.ts` | "A22: the phone plays the longest buzz once and drops hidden and disabled requests" |
| Keep the HUD and touch controls still during a hit | `packages/shell/tests/journeys/feel.spec.ts` | "moves only the canvas by" |
| Lower shake, flash and the death tint | `packages/shell/tests/features/feel/feel.test.ts` | "A24: Less halves movement and light, None removes them, Hit flash controls only light" |
| Limit flashes and hold the death tint for game time | `packages/shell/tests/journeys/feel.spec.ts` | "A25: five hits a second light the edge three times, then death rises and clears on game ticks" |
| Control the active gamepad's motors | `packages/shell/tests/journeys/feel.spec.ts` | "A26: only an active motor shows strength, and Buzz controls scaled dual rumble" |
| Read why a setting is dimmed in six languages | `packages/shell/tests/journeys/feel.spec.ts` | "A24 and A27: Playing notes stay readable and focusable" |
| Keep notes inside their outlines when resizing | `packages/shell/tests/journeys/feel.spec.ts` | "A27: tablet outlines clear notes after a short layout" |
| Keep the danger bar visible after resuming | `packages/shell/tests/journeys/feel.spec.ts` | "A28 and A29: a changed bar expires after two seconds, warns at half and stays at a quarter" |
| Outline empty health tracks against the chip and hide unchanged bars at the start of a round | `packages/shell/tests/journeys/feel.spec.ts` | "A28: a bar starting in danger waits for a change in each new round" |
| Distinguish bar levels in every palette | `packages/shell/tests/features/theme/palettes.test.ts` | "words read, the focus ring shows, the players differ" |
| Pause a level change and cross the swap at each motion level | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A30: fade holds on pause and covers the swap" |
| Read one sign for three seconds at full speed or six seconds at half speed | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A31, A32: one live sign for 180 ticks" |
| Follow rapid meter updates without restarting the fill | `packages/shell/tests/features/theme/responses.test.ts` | "rapid meter updates preserve momentum through a reversal" |
| Return a floating stick and fill a meter consistently across display rates | `packages/shell/tests/features/theme/responses.test.ts` | "meter and floating stick follow the same path across refresh rates" |
| Snap meter and stick with Less motion | `packages/shell/tests/features/theme/responses.test.ts` | "Less motion snaps both parts on release and during a move" |
| Return a floating stick above a sign even if the sign resizes mid-slide | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A32: a floating stick follows the thumb while a sign holds its home higher" |
| Read a sign between the stick and buttons in a short game | `packages/shell/tests/journeys/game-pieces.spec.ts` | "the short sign fits between unmoved controls" |
| Watch a fade or sign in a replay and clear it by seeking or closing | `packages/shell/tests/journeys/game-pieces.spec.ts` | "at Normal and clears it on seek and close" |
| Clear a sign or fade on Lose | `packages/shell/tests/journeys/game-pieces.spec.ts` | "leaves no round feedback behind Lose" |
| Load a save from the same sign window | `packages/shell/tests/journeys/game-pieces.spec.ts` | "loading an earlier save inside the same sign window" |
| Start over with a sign from tick zero | `packages/shell/tests/journeys/game-pieces.spec.ts` | "starting over from Pause" |
| Keep the sign through pause and clear it when leaving | `packages/shell/tests/journeys/game-pieces.spec.ts` | "pause and resume keep one live sign" |
| Float a stick during a sign | `packages/shell/tests/journeys/game-pieces.spec.ts` | "a floating stick follows the thumb" |
| Read the loss count in all six languages | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A33: Lose reads the three deaths" |
| Speed up the credits or wait for them to end | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A34: Enter and Use quadruple travel, Escape leaves and the last line sends done" |
| Hold and leave credits on a phone or gamepad | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A34: pad A holds, B leaves, a finger holds and Back is always there in a short box" |
| Hold the second pad to roll credits faster with no text scale | `packages/shell/tests/journeys/game-pieces.spec.ts` | "the second connected pad speeds up credits" |
| Read clip credits in both orientations and move through them with a gamepad | `packages/shell/tests/journeys/credits.spec.ts` | "clip credits" |
| Read still credits with reduced motion | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A34: still credits have Back and no hint" |
| Keep the countdown ring inside its card, pause during the count and replay a finished round | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A35: resume holds ticks, can pause again and replays exactly" |
| Resume with Escape, browser Back, B or Start | `packages/shell/tests/journeys/game-pieces.spec.ts` | "on Pause starts the countdown before play steps" |
| Compare a round with and without the count | `packages/shell/tests/journeys/game-pieces.spec.ts` | "A35: the same seeded round has the same hash without the count" |

## Making a game (`create-automata`, `tools`)

| Journey | Test file | Test |
| --- | --- | --- |
| Check a flow's player limits and join destinations | `packages/tools/tests/features/commands/plays.test.ts` | "check: player bounds and both join exits have actionable failures" |
| Check player colours and marks against a custom theme | `packages/tools/tests/features/check/check.test.ts` | "check: short palettes and marks warn without failing, dark surfaces fail with the colour and ratio" |
| A newcomer makes a game with one line, plays it, saves and loads it, and puts it on a link (phone, tablet, computer) | `packages/tools/tests/journeys/newcomer.spec.ts` | "a newcomer makes a game with one line, plays it, and puts it on a link" |
| Move the starter square only with the move action | `packages/tools/tests/features/commands/starter.test.ts` | "the starter ignores a held pointer and follows the move stick" |
| A new game gets its name and the packages at their own version | `packages/create-automata/tests/create.test.ts` | "it makes a game with its name and the packages at its own version" |
| Plan a game in either starter's wiki and track the five ship rows | `packages/create-automata/tests/create.test.ts` | "both starters include a game wiki and five waiting ship rows" |
| A new game includes its own guide, both sets of skills and the MCP settings | `packages/create-automata/tests/create.test.ts` | "it makes the agent guide, the skills in both places agents look, and the tools' address" |
| The starter passes the same check from the command line and MCP | `packages/tools/tests/features/check/starter-skills.test.ts` | "check: a game as made has every skill and is all good" |
| Both starters include the environment skills and restore changed copies with `--fix` | `packages/tools/tests/features/check/starter-skills.test.ts` | "RST-69 check --fix restores changed skills in ${base}" |
| Both starters report and restore missing or changed character guides | `packages/tools/tests/features/check/starter-skills.test.ts` | "RST-69 check names and repairs missing and changed character skills in ${base}" |
| Skills in the tools and both starters stay free of vendor names and keys | `packages/world-builder/tests/brief.test.ts` | "RST-82 skills and Step 23 source and builds stay neutral" |
| Games can omit skills and add them later with `--fix` | `packages/tools/tests/features/check/starter-skills.test.ts` | "check: a game with no skills folder is not asked for any, and --fix gives it them" |
| Each tool has a command in the starter and a row in its guide | `packages/tools/tests/features/check/starter-skills.test.ts` | "every command and MCP tool is in the tools skill and the game's scripts" |
| See who plays each role and how many builders can work at once | `packages/tools/tests/features/team/team.test.ts` | "team: command line shows all five roles and preserves command arguments" |
| A newcomer can follow the files, commands and functions in the guides | `packages/tools/tests/features/check/starter-skills.test.ts` | "everything a skill or the guide names is really there" |
| Making a game never writes over a folder with things in it | `packages/create-automata/tests/create.test.ts` | "it never writes over a folder that has things in it" |
| With no name, making a game asks for one, and with no terminal says how at once | `packages/create-automata/tests/cli.test.ts` | "with no name and no terminal it fails at once in plain words, and asks nothing" |
| Compare the keeper’s surfaces at the quay’s six-metre camera distance and replay the walk | `packages/sample-3d/tests/journeys/figure.spec.ts` | "G3D-13 and G3D-14 keeper surfaces agree and the recording replays in Node" |
| Walk the quay in Lantern Yard | `packages/sample-3d/tests/journeys/walk.spec.ts` | "G3D-8 walk the quay and look around" |
| Pick 3D at the prompt or pass `--3d` and check the game | `packages/create-automata/tests/cli.test.ts` | "3D-47 the flag skips the question and the terminal accepts 3D" |
| Choose who builds your games once | `packages/create-automata/tests/cli.test.ts` | "T8: a first game asks who builds it and saves one agent privately" |
| Skip team setup with `--no-team` | `packages/create-automata/tests/cli.test.ts` | "T12: --no-team skips only the team question" |
| Copy the supplied figure and model when the starter lists only the base template. | `packages/create-automata/tests/cli.test.ts` | "a supplied base template alone selects its figure and model" |
| Make a 2D game by default in a script | `packages/create-automata/tests/cli.test.ts` | "with no terminal it makes a 2D game and asks nothing; --2d says the same with no question" |
| The starter's game keeps its squares in the world and what was reached in its shared yard, and wins after three | `packages/tools/tests/features/commands/starter.test.ts` | "reaching all three wins, and the square never leaves the picture" |
| Edit the coin in the 2D starter's scene file while the game runs, and see it move | `tests/starter-scene.test.ts` | "editing the coin in the 2D starter's scene file moves the live coin, and the play replays to an equal hash" |
| Edit the scene file after the first coin, and see the coin in play move | `tests/starter-scene.test.ts` | "after the first coin, an edit moves the coin that is in play" |
| Edit the coin in the 3D starter's scene file while the game runs, and see it move | `tests/starter-scene.test.ts` | "a saved edit of the 3D starter's scene file moves the live coin, as the shell hands it over" |
| Copy the first two samples of the design into a game, and they compile | `tests/spec-samples.test.ts` | "both samples and the 2D starter compile, and a call that is not there does not" |
| A mistake in the starter's scene file is named with its place in the file | `packages/tools/tests/features/check/kinds.test.ts` | "a mistake in the starter's scene file is named with its file and line" |
| Keep built files, asset sources and tool files of a new game out of git | `packages/create-automata/tests/create.test.ts` | "RST-83 both games ignore intake, built output and .automata" |
| automata --help lists every command with what it does | `packages/tools/tests/features/commands/registry.test.ts` | "automata --help lists every command in the registry with its summary" |
| Discover optional 3D command packs | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 each game lists and runs its own pack commands on the command line and MCP" |
| Reject a format 1 recipe and locate invalid seam joins. | `packages/characters/tests/appearance.test.ts` | "RST-116 format 1 points to outfit and bad joins point to the offending edge" |
| Upgrade [garment layers](../examples/outfit3D.json) in their original order. | `tests/character-kinds.test.ts` | "outfit layers upgrade in mask order and accept independent nonnegative ranks" |
| Check mirrored limb motion and flexion on both supplied rigs. | `packages/3d/tests/features/bake/check-poses.test.ts` | "paired limbs mirror each bend and flex in the anatomical direction on both figures" |
| Compare browser poses and garment leaks without a graphics device. | `packages/3d/tests/journeys/pose-leaks.spec.ts` | "M4A.1e check poses and layer leaks match the Node and Bun report" |
| Compare joint limits and garment leaks across runtimes. | `packages/3d/tests/features/bake/check-poses.test.ts` | "Node and Bun produce identical check poses and layer reports" |
| Keep skin visible at a folding cuff and hide inner fabric across a loose fit. | `packages/3d/tests/features/bake/layers.test.ts` | "a folding cuff exposes skin while a loose layer hides fabric five centimetres below it" |
| Diagnose visible layers by rank and normal distance. | `packages/3d/tests/features/bake/layers.test.ts` | "only a higher worn layer hides a sample within four centimetres of its footprint" |
| Keep fabric colours inside the atlas gutter. | `packages/characters/tests/atlas-seams.test.ts` | "red and blue pieces keep their own colour at every sampled seam" |
| Spend more samples where sleeves stretch. | `packages/3d/tests/features/bake/stretch.test.ts` | "a bending sleeve spends more of its sample budget on the elbow than the cuff" |
| Limit upper and lower sleeve splats at open cuffs and keep full overlap mid-sleeve. | `packages/3d/tests/features/bake-splats/cuff.test.ts` | "upper and lower sleeve splats stop at open cuffs and keep their full overlap mid-sleeve" |
| Distinguish a passing limb from a penetration. | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "a foreground limb must exit clear of the outer face to occlude it" |
| Limit foreground splat coverage to the contact range. | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "foreground splats stop occluding the report beyond the four centimetre contact range" |
| Resolve support sections on renamed rigs. | `packages/characters/tests/clearance.test.ts` | "joint aliases and explicit bone maps preserve the same support sections" |
| Explain layer leaks and suggest a repair (advisory). | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "same-colour holes and removed outer splats both produce repair instructions" |
| Find a hole even when both layers are white. | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "a hole in a white coat reveals a white body while an intact coat passes" |
| Report small holes at 64, 128 and 256 pixels wide. | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "a small hole in the coat produces a diagnostic at every report size" |
| Identify missing splats independently of mesh faults. | `packages/3d/tests/features/bake/layer-leaks.test.ts` | "removing coat splats exposes the inner layer only in the splat report" |
| Bake a bare figure or a partial outfit without requiring a slot. | `packages/characters/tests/partial-outfit.test.ts` | "a listed empty outfit resolves to the same garment list as a bare recipe" |
| Dye unpainted lips and eyes in an RGBA skin. | `packages/characters/tests/partial-outfit.test.ts` | "preserve painted eyes and dye transparent facial features" |
| Share an [outfit](../examples/outfit3D.json) and [hair](../examples/hair3D.json) between recipes | `tests/character-kinds.test.ts` | "listed clothes and hair bake exactly like the inline recipe" |
| Mix clips by [speed](../examples/animation3D.json) | `tests/animation.test.ts` | "blend shares cover a line, a field and degenerate hulls" |
| Compose a walk with a corrected blend and deliver clip events in late | `tests/animation.test.ts` | "a walk composes with blend corrections before tracks and final markers arrive in late" |
| Synchronize clips by phase | `tests/animation.test.ts` | "synchronized samples share phase across unequal clip lengths" |
| Reach targets after mixing the pose | `tests/animation.test.ts` | "two-bone corrections reach positions, subjects and sockets in file order" |
| Follow a moving target with a limited turn in [Pose practice](../../packages/examples-3d/pose/src/main.ts) | `packages/3d/tests/features/animation/solvers.test.ts` | "lookAt and aim follow a moving subject up to the turn limit" |
| Copy a joint’s position, rotation or scale | `packages/3d/tests/features/animation/solvers.test.ts` | "later constraints see the earlier turn and blend only selected channels in model space" |
| Reach a point with a chain of bones | `packages/3d/tests/features/animation/solvers.test.ts` | "six joints reach within a millimetre and straighten beyond reach" |
| Lay a tail along a path | `packages/3d/tests/features/animation/solvers.test.ts` | "splineIK walks unequal path segments without shortening bones around corners" |
| Transfer motion between the two base figures | `packages/3d/tests/features/rig/fit.test.ts` | "1,000 poses round trip through both default rigs within a tenth of a degree in Node and Bun" |
| Follow [a guide’s movements](../examples/animation3D.json) at half weight | `tests/animation.test.ts` | "retarget blends a live figure by id or model and replays to its recorded hash" |
| Replay a two-bone reach | `tests/animation.test.ts` | "A-28a replays the two-bone animation with its original state and matrix hashes" |
| Move numbers in [ticks](../examples/clip2D.json) or [frames](../examples/clip3D.json) | `tests/animation.test.ts` | "frame and tick tracks agree after a seek and rollback at three draw rates" |
| Play [sprite states](../examples/animation2D.json) on either stage and [joint states](../examples/animation3D.json) on a figure | `tests/animation.test.ts` | "one state graph crosses the same markers on stage sprites, world sprites and joints at three draw rates" |
| Draw at three rates with one marker schedule | `packages/2d/tests/features/run/webgpu.spec.ts` | "clip markers and property tracks keep their ticks at 30, 60 and 144 draws per second" |
| Enter a volume and use a nearby option as a starter player or an entity | `tests/starter-scene.test.ts` | "starter only starts sequences for the player entering and using the right zone" |
| Finish [footsteps](../examples/clip2D.json) before changing state | `tests/animation.test.ts` | "a fast 2D state finishes its markers before the next frame zero" |
| Carry a socket through a walk and a gesture | `tests/animation.test.ts` | "the walk and the current clip reach the joint and its socket together" |
| Play a GLB clip by name and receive its markers | `tests/animation.test.ts` | "direct playback matches the GLB clip on this model before another model" |
| Apply wind to 2D bodies in a scene | `tests/effectors.test.ts` | "wind moves only 2D rigid bodies inside its pixel bounds" |
| Apply wind and switch every shape on a body | `tests/effectors.test.ts` | "wind pushes a rigid body and a collider action saves every disabled shape" |
| Keep the mouth closed in silence and ignore short peaks. | `packages/characters/tests/mouth.test.ts` | "silence stays closed and a one-tick spike does not interrupt a held shape" |
| Generate the same speech cues from loudness in both runtimes. | `packages/characters/tests/mouth.test.ts` | "a rising WAV gives closed, narrow, open and wide at identical ticks in Node and Bun" |
| Save mouth markers with the sound file. | `packages/tools/tests/features/commands/mouth.test.ts` | "sound mouth and sound_mouth write only the recorded sound markers and leave bad inputs alone" |
| Make speech cues from subtitles and recorded markers | `packages/characters/tests/mouth.test.ts` | "text is NFC, non-Latin letters open and close once, and sound markers keep their offsets" |
| Describe [joint transforms](../examples/pose3D.json) and [clip markers](../examples/clip3D.json) | `tests/character-kinds.test.ts` | "a clip links the model and keeps curves in the GLB" |
| Upgrade character files and inspect their schemas | `tests/character-kinds.test.ts` | "upgrades once and writes the public example byte for byte" |
| Fit and stitch panels in a [format 2 outfit](../examples/appearance3D.json) | `packages/characters/tests/outfit.test.ts` | 'RST-116 and RST-38 ' + base + (closed ? ' closed' : ' open') |
| Weld a cuff and share normals across the seam. | `packages/characters/tests/outfit.test.ts` | "RST-116 a single cuff weld removes one column and shares every normal" |
| Fit both hands to a ball, rod and box | `packages/characters/tests/motion.test.ts` | 'both hands close each pad onto a ball, rod and box without penetration' |
| Shape a figure with 30 body and 23 face controls | `packages/characters/tests/shape.test.ts` | id + ' each body and face control deforms a continuous surface' |
| Check trouser clearance with the rest of the outfit removed. | `packages/characters/tests/partial-outfit.test.ts` | 'bake the ' + name + ' figure' |
| Check draped garment clearance | `packages/characters/tests/clearance.test.ts` | 'RST-117 stitched vertex clearance in rest and ten poses on ' + base |
| [Validate a base figure](../examples/baseFigureTemplate3D.json) and identify missing or repeated joints. | `packages/characters/tests/template.test.ts` | "missing, unknown and shared joints identify the part to repair" |
| Fit the same clothes to a different body and bake its motion. | `packages/characters/tests/template.test.ts` | "a third template wears the existing outfit and hair, walks and bakes bound splats" |
| Rename a base figure through the appearance reference. | `tests/character-kinds.test.ts` | "renaming a template changes the base picker value and keeps the recipe controls" |
| Check a [character recipe](../examples/appearance3D.json) and its colours | `packages/characters/tests/appearance.test.ts` | "RST-35 the published recipe matches the spec and keeps custom colours by default" |
| [Sculpt a skinned body and face](../../packages/characters/README.md#sculpt-a-skinned-mesh-in-node) | `packages/characters/tests/shape.test.ts` | id + ' RST-38 a grounded skinned figure reaches its requested height' |
| [Fit clothing and hair and paint one atlas](../../packages/characters/README.md#fit-clothing-and-hair-in-node) | `packages/characters/tests/outfit.test.ts` | "a custom skin preserves facial paint and shading alongside the painted fabrics" |
| [Tailor a coat, trousers, strap and closed laced boots](../../packages/characters/README.md#tailored-garments) | `packages/characters/tests/appearance.test.ts` | "RST-144 a tailored garment names real panels and keeps boot trims on the feet" |
| Check that boots enclose and hide toes. | `packages/characters/tests/cover.test.ts` | 'RST-141 ' + id + ' boots enclose every toe and hide it' |
| Check skin coverage at rest, during actions and in deep folds. | `packages/characters/tests/cover.test.ts` | 'RST-142 ' + id + ' keeps skin under its cloth at rest, in four actions and at 120 degree folds' |
| Check that collar points rest on the coat. | `packages/characters/tests/collar.test.ts` | 'RST-145 ' + id + ' collar points rest on the coat in every pose' |
| Keep the strap outside the coat and collar in every pose. | `packages/characters/tests/collar.test.ts` | 'RST-145 ' + id + ' baldric stays outside the coat and collar in every pose' |
| Bend locks over a collar without crossing either fold. | `packages/characters/tests/collar.test.ts` | id + ' hair clears the stand and fall in every check pose' |
| [Fit hair under a hat and leave lashes on the eyelids](../../packages/characters/README.md#hair) | `packages/characters/tests/hair.test.ts` | base.id + ' keeps long and short hair clear of the hat in every check pose' |
| Keep the temples, fringe and nape covered under a hat with or without a high collar. | `packages/characters/tests/hair.test.ts` | 'Keeper keeps her hair below the brim' + (coat ? ' and clears the high collar' : '') |
| Tuck a lock that starts directly above the scalp centre. | `packages/characters/tests/hair.test.ts` | 'Keeper tucks a lock starting on the crown axis under the hat in every check pose' |
| [Build hair and lashes in a stable order](../../packages/characters/README.md#hair) | `packages/characters/tests/hair.test.ts` | 'Node and Bun replay the same hair and four lid strips in the same order' |
| Keep skin colour out of distant wisps and lashes | `packages/characters/tests/hair.test.ts` | "authored wisps and lashes stay dark and feathered down to the last mip" |
| [Cover the scalp and layer sculpted hair](../../packages/characters/README.md#hair) | `packages/characters/tests/hair.test.ts` | 'RST-143 ' + id + ' hair leaves no bare scalp from any side' |
| Dye skin while preserving eyes, lashes, brows, lips and highlights. | `packages/characters/tests/outfit.test.ts` | "a custom skin preserves facial paint and shading alongside the painted fabrics" |
| [Author and bake two skinned characters](../../packages/characters/README.md#author-a-figure) with face detail and no chest skin under the shirt | `packages/characters/tests/author.test.ts` | 'RST-37 and RST-44 ' + id + ' compiles deterministically and follows ten poses' |
| Read flexion from relative joint rotation | `packages/characters/tests/cloth.test.ts` | "RST-43 flexion reads both bone rows and ignores shared rotation" |
| Check folded sleeves and knees | `packages/characters/tests/flexion.test.ts` | 'RST-117 flexion holds elbow and knee panels clear through ten poses on ' + base |
| Step each copy once and release its motion when it leaves the scene. | `packages/3d/tests/features/figure-draw/deformers.test.ts` | "a provider steps once per drawn copy, preserves flexion indices and releases its copies" |
| Check hair displacement at each guide depth. | `packages/characters/tests/guides.test.ts` | "graded motion stays finite and bounded for 120 ticks on fresh guides" |
| Preserve spring motion across skipped draws | `packages/characters/tests/cloth.test.ts` | "RST-43 springs keep moving at half rate and over a dropped frame" |
| Identify the oversized panel | `packages/characters/tests/cloth.test.ts` | "RST-118 a 129th node names the panel to resize" |
| Restart graded springs at rest after a seek or reset. | `packages/characters/tests/cloth.test.ts` | "RST-118 springs start at rest on load, seek and reset" |
| Refuse an oversized lattice | `packages/characters/tests/cloth.test.ts` | "RST-118 a 129th node names the hair setting to lower" |
| Replay a game with cloth and hair motion | `packages/characters/tests/cloth.test.ts` | "RST-39 recorded play has identical hashes with motion on, off and reset every 60 ticks" |
| Load a bound format 2 splat figure without fetching its mesh. | `packages/characters/tests/standalone.test.ts` | "RST-88 a format 2 splat-only actor opens without fetching the source mesh" |
| Bake bound splats and compare ten poses | `packages/characters/tests/cloth.test.ts` | "RST-43 and RST-88 bound splats follow their source triangle through ten poses" |
| Exclude hidden triangles from sampling even when they carry cloth weights. | `packages/3d/tests/features/bake-sample/sample.test.ts` | "covered triangles are never sampled, with or without cloth weights" |
| Keep seam samples inside the atlas gutter | `packages/3d/tests/features/png/read.test.ts` | "cloth seam taps stay in the four-pixel gutter and never wrap a scanline" |
| Check coat leaks, exposed forearms and strap visibility in jumps, runs and reaches | `packages/examples-3d/figure/tests/figure.spec.ts` | "RST-43 both coats hide inner splats in rear and three-quarter jumps" |
| [Turn around overlapping translucent splats](../../packages/examples-3d/figure/README.md) and switch to ordered coverage at Low. | `packages/3d/tests/features/splat-surface/sorted.spec.ts` | "sorted splat colours, hysteresis and buffer writes on ${backend}" |
| Watch [the Keeper and Watchman in a gust](../../packages/examples-3d/figure/README.md#strand-motion) and replay their turns and stops. | `packages/examples-3d/figure/tests/strands.spec.ts` | "Keeper and Watchman walk, turn and stop at " |
| Grade each [sheet row](../../packages/cloth/README.md#cloth-sheets) from the pin to the free edge. | `packages/cloth/tests/sheet.test.ts` | "compute and fallback share a smooth response from the pin to the authored free edge" |
| Draw a [cloth sheet](../../packages/cloth/README.md#cloth-sheets) on four figures and lower the fifth to chains. | `packages/cloth/tests/sheet.test.ts` | "four 32 by 32 sheets use storage and the fifth panel falls back to chains" |
| Compare a [hanging sheet](../../packages/cloth/README.md#cloth-sheets) in a steady breeze on WebGPU and WebGL2. | `packages/cloth/tests/sheet.test.ts` | "sheet constraints, collider clearance and wind deflection on compute and chains" |
| [Compare cloth on meshes and splats](../../packages/characters/README.md#draw-cloth-in-vintage-and-modern) on `/figure/` in Vintage and Modern. | `packages/examples-3d/figure/tests/figure.spec.ts` | "RST-43 and RST-88 cloth coverage and release in Vintage and Modern on ${backend}" |
| Reverse a walk or run without lunging in the [pose example](../../packages/examples-3d/pose/) | `packages/characters/tests/reversal.test.ts` | "walk and run reversals keep both figures in stride and replay every joint" |
| Keep planted feet steady on the deck, ramp and steps. | `packages/characters/tests/motion.test.ts` | "RST-40 stance stays locked on the deck and legs reach the ramp and steps" |
| Check eight distinct gestures. | `packages/characters/tests/motion.test.ts` | "eight gestures drive distinct poses and preserve finite joint matrices" |
| Pass a parcel | `packages/characters/tests/troupe.test.ts` | "RST-41 hands clear the other torso throughout the pass and meet at the grip" |
| Perform a four-person script with silent speech | `packages/characters/tests/troupe.test.ts` | "RST-42 four actors hit their marks and speak on the shared clock without audio" |
| Hold, scrub and change scenes with the clothed cast on `/troupe/`. | `packages/examples-3d/troupe/tests/troupe.spec.ts` | 'Plaza troupe ' + backend |
| Compare saved pose numbers in browsers | `packages/characters/tests/motion.spec.ts` | "RST-36 compare the 240-tick walk with Object.is" |
| Curl each finger independently, spread the hand and point with a straight index finger. | `packages/characters/tests/expression.test.ts` | "RST-119 each curl moves only three joints, spread only the first joints and point keeps the index straight" |
| Keep the eyes and lips aligned after body and face customization. | `packages/characters/tests/splat-face.test.ts` | "body and face sliders move the animation with the sculpted eyes and lips" |
| Match untagged eyes to authored regions and replay poses. | `packages/characters/tests/splat-face.test.ts` | " infers the same face as the author and seeks back to rest without drift" |
| Let the eyes lead the head and ease brows, cheeks and mouth corners while blinks and speech stay on cue. | `packages/characters/tests/dynamics.test.ts` | "eyes lead the head and expressions ease without delaying a blink or speech" |
| Ease lean, crouch, shift and reactions without moving footfalls or the landing pulse. | `packages/characters/tests/dynamics.test.ts` | "posture follows all four intents while stride and landing stay on the authored tick" |
| Resume an interrupted turn with the same face and body motion. | `packages/characters/tests/dynamics.test.ts` | "a mid-turn save restores moving eyes, head, expression and posture on every subsequent tick" |
| Start at rest when loading older motion data, teleporting or respawning. | `packages/characters/tests/dynamics.test.ts` | "old saves, teleports and respawns start at the current target with no residual velocity" |
| Mix seven expressions without changing neutral blinks or speech. | `packages/characters/tests/expression.test.ts` | "seven distinct expressions mix by weight and neutral preserves blink and speech bytes" |
| Lead with the eyes and keep irises within the lids. | `packages/characters/tests/expression.test.ts` | "eyes lead until the gaze limit and both iris discs stay inside the lids for 1,000 seeded targets" |
| Compare seven splat expressions on the dressed pair, both 48,000-splat base figures and Harbour. | `packages/examples-3d/figure/tests/faces.spec.ts` | "M4A.1o seven expressions on three templates at " |
| Apply eye lead, automatic blinks and per-side lid and brow controls to mapped joints. | `packages/characters/tests/expression.test.ts` | "RST-119 mapped face joints follow eye lead, side controls and the automatic blink" |
| Keep shared blink and brow defaults and clamp side overrides. | `packages/characters/tests/expression.test.ts` | "RST-119 legacy expressions set both sides and overrides stay in range" |
| Save and replay hand and face motion with identical hashes. | `packages/characters/tests/expression.test.ts` | "RST-119 a saved and replayed performance has the same game and world hash" |
| On `/pose/`, reach and wave. Check finger spread and the solved gaze, lid and brow values. | `packages/examples-3d/pose/tests/pose.spec.ts` | 'RST-67 and RST-68 walk and act on ' + route + ' ' + backend |
| Jump and land on the capsule deck. | `packages/examples-3d/capsule/tests/capsule.spec.ts` | "RST-67 and RST-68 jump leaves the deck and lands again" |
| Get the same template report on the CLI and MCP, read provenance and catch edited figures. | `packages/tools/tests/features/commands/packs.test.ts` | "RST-37 author, record, bake and reject edited figures in a game" |
| List figure controls and check appearances | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 figure limits and check are discovered together on the CLI and MCP" |
| Check [a sector plan](../examples/sectors3D.json) with `automata environment check yard` | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 environment check reads the same plans without writing through CLI and MCP" |
| Check link distances, obstacle radii and agent milestones with `automata check` | `packages/tools/tests/features/commands/packs.test.ts` | "automata check reports navigation milestones and distances from walkable ground" |
| Walk [the tower route](../examples/navigation.md) over a baked mesh and compare it with the build query | `tests/navigation-agreement.test.ts` | "runtime corridors agree with baked routes within five percent" |
| Walk straight from a shared portal vertex without backtracking | `packages/worlds/tests/features/navigation/route.test.ts` | "starting on the shared vertex of two portals walks two metres directly to the destination" |
| Replay four link types and take a detour when ladders are refused | `packages/worlds/tests/journeys/navigation.spec.ts` | "M4B.7e hash matches every tick through four links and a ladder detour" |
| [Muffle sound through sector walls](../../packages/worlds/README.md#muffle-sound-through-sector-walls) | `packages/worlds/tests/journeys/occlusion.spec.ts` | "M4B.7i a closed sector door halves bass and muffles treble until it opens" |
| [Check sector visibility](../../packages/worlds/README.md#check-sector-visibility) across open yards, ceilings, doors and partitions | `packages/worlds/tests/journeys/occlusion.spec.ts` | "M4B.7g the browser agrees with Node on 10,000 sector rays" |
| Apply door and partition changes after multiple ticks or a restore, before drawing | `packages/worlds/tests/features/occlusion/presentation.test.ts` | "presentation batches ticks and restores both boxes without changing saved facts or hashes" |
| [Steer walkers](../examples/steering.md) across a square and replay a save in the crowd | `packages/worlds/tests/journeys/steering.spec.ts` | "M4B.7f 32 walkers replay 1200 crossing ticks with the same hashes" |
| Compare steering and build-time crowd motion | `packages/world-builder/tests/steering.test.ts` | "compare crowd update time and smoothness as two walkers pass in the yard" |
| Bake [a tower](../examples/navigation3D.json) and distinguish a route up the stairs from a partial route to the roof | `packages/world-builder/tests/navigation.test.ts` | "a baked ladder stays separate from complete and partial routes on two floors" |
| Build [a sector plan](../examples/sectors3D.json) with `automata environment build yard` and verify it with `automata check` | `packages/tools/tests/features/commands/packs.test.ts` | "RST-21 environment build repairs missing, stale and edited files through CLI and MCP" |
| Scatter [soft volumes](../examples/splat-scatter.json) with `automata splats scatter grove` | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 splats scatter writes identical files through CLI and MCP" |
| Keep growth above the floor and clear of solid walls | `packages/world-builder/tests/splat-scatter.test.ts` | "RST-33 stored centres clear sloped floors, walls and holes for every kind" |
| Choose a surface only for foliage or soft assets | `packages/world-builder/tests/splat-scatter.test.ts` | "RST-29 only foliage and soft placements may choose a surface" |
| Draw environment pieces as meshes by default | `packages/worlds/tests/features/environment/compile.test.ts` | "RST-29 an omitted piece surface compiles as mesh" |
| Rebake [courtyard light](../../packages/world-builder/README.md#baked-light) with `automata environment light yard` | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 environment light rebakes built geometry through CLI and MCP" |
| Build [a sector shell](../examples/sectors3D.json) with separate lightmap charts | `packages/world-builder/tests/shell.test.ts` | "RST-87 every chart has two clear texels on all sides and packs identically" |
| Share a [lamp](../examples/prefab3D.json) across scenes and save identical code and JSON | `packages/3d/tests/features/scene/prefabs.test.ts` | "one scene in code and JSON has identical canonical bytes and hashes" |
| Change one field of a nested prefab | `packages/3d/tests/features/scene/prefabs.test.ts` | "inner, outer and saved patches keep sibling fields linked to the file" |
| Revert one field and apply another to every instance | `packages/3d/tests/features/scene/prefabs.test.ts` | "revert one field and apply the other to the prefab in one undoable transaction" |
| Keep the previous scene while loading a replacement | `packages/3d/tests/load.test.ts` | "a missing colour map leaves the previous scene and shared model on screen" |
| Load the [harbour](/world/) with navigation, collisions and lighting | `packages/worlds/tests/features/built-world/loading.test.ts` | "a portal loads the baked world atomically and opposite read orders give equal hashes" |
| Dress a character and attach its sockets | `packages/characters/tests/load.test.ts` | "one character loads its rig, clips, separate outfit, hair and sockets" |
| Load a moved file by id or uid | `packages/core/tests/features/assets/locate.test.ts` | "a moved file loads once by id and uid with one repair warning" |
| Keep file lookup out of builds | `packages/shell/tests/features/live/locate.test.ts` | "production loads by uid without the development lookup" |
| Repair moved assets and undo the path change | `packages/tools/tests/features/commands/references.test.ts` | "a digest repairs a moved asset once, with undo, and never guesses after an edit" |
| Discard a download if the corrected input misses the portal | `packages/core/tests/features/assets/prediction.test.ts` | "a correction discards a predicted portal even if replay ends early (early outcome: %s)" |
| Check both ends of a portal between environments | `tests/prefab-links.test.ts` | "a portal checks its arrival in the named environment and keeps only its local route" |
| Check a link to another environment on disk | `packages/worlds/tests/features/environment/check.test.ts` | "automata check accepts a complete link to a second environment" |
| Check a [prop](../examples/prop3D.json) and its attachment points | `tests/kit-kinds.test.ts` | "a prop links its model and each material slot and checks its collider and sockets" |
| Render repeatable waves and noise | `packages/core/tests/features/audio/audio.spec.ts` | "waves and seeded noise give equal nonzero samples on repeated offline renders" |
| Play a synthesized effect through its bus | `packages/core/tests/features/audio/audio.spec.ts` | "playSound uses a voice without fetching a recording and respects its mix" |
| Reject duplicate layer IDs in a synthesized sound | `packages/core/tests/features/audio/layers.test.ts` | "sound files reject duplicate voice layer ids" |
| Preserve the shell cue in both channels | `packages/shell/tests/features/access/tones.spec.ts` | "the shell cue keeps both pitches, timing, gain envelope and left pan" |
| Validate a [sound without a recording](../examples/sound-voice.json) | `tests/kit-kinds.test.ts` | "a sound takes exactly one recording or voice and a voice needs no asset" |
| Link a [sound](../examples/sound.json) to a recording | `tests/kit-kinds.test.ts` | "a sound needs an audio asset even when a content file has the same id" |
| Compile a [blueprint](../examples/blueprint3D.json) from code or a file | `tests/kit-kinds.test.ts` | "all 21 packaged kits are canonical and compile from either form" |
| Upgrade a kit and inspect the three schemas | `packages/tools/tests/features/check/kit-kinds.test.ts` | "check saves a legacy kit once and content describes the kit, prop and sound fields" |
| Compile [kit blueprints](../../packages/world-builder/README.md#kit-blueprints) into material groups | `packages/world-builder/tests/blueprints.test.ts` | "the same blueprint writes identical geometry in Node and Bun" |
| Snap trim to openings and audit the kit library | `packages/world-builder/tests/anatomy.test.ts` | "RST-28 opening frames follow both size and position" |
| Build the shell, trim, placed models and scattered canopies together | `packages/world-builder/tests/layers.test.ts` | "RST-18 and RST-21 all four layers reproduce and every output is checked" |
| Keep hinged openings clear of trim and out of baked shadows | `packages/world-builder/tests/layers.test.ts` | "RST-30 moving kits clear the frame and never occlude baked light" |
| Paint a prepared sign on a wall without changing its owner or depth | `packages/3d/tests/vintage/vintage-surfaces.spec.ts` | "RST-89 sign pixels keep wall depth and owner on" |
| Show only bound keyboard and gamepad hints in the camera yard and keep Drag in Controls | `packages/examples-3d/camera/tests/camera.spec.ts` | "RST-99: camera hides unbound hints but keeps Drag in Controls" |
| Fade the timber post and keep the follow camera above the floor at the west wall | `packages/examples-3d/camera/tests/camera.spec.ts` | "A-26b follow rig fades the timber post and shortens the arm at the west wall" |
| Walk past dithered posts, railings and trees at full shoulder distance and shorten the arm against a wall | `packages/examples-3d/camera/tests/camera.spec.ts` | "RST-13, RST-34, RST-67, RST-68 walk past props in camera" |
| Orbit behind a dithered partition, clear both rows of props and stop the arm at a solid wall | `packages/examples-3d/orbit/tests/orbit.spec.ts` | "RST-13, RST-34, RST-67, RST-68 walk past props in orbit" |
| Walk the harbour through a gate, up a slope and onto the pier on both renderers | `packages/examples-3d/world/tests/world.spec.ts` | "RST-19, RST-67, RST-68 cross the harbour and return" |
| Render stock textures and flat finishes on meshes and splats in the [Vintage courtyard](../../packages/3d/look.md#vintage). Check that glass tints the actor and preserves depth | `packages/3d/tests/vintage/vintage-surfaces.spec.ts` | "RST-22, RST-85, RST-89 Vintage courtyard on both software backends" |
| Move the sun across a column, select the nearest 32 lamps and check the contact shadow curve on a neutral texture override | `packages/3d/tests/vintage/vintage-lights-shadows.spec.ts` | "RST-22, RST-23, RST-24, RST-85 nearest lights, soft contacts and moving sun on both backends" |
| Match window, door and perimeter vertices across the shell | `packages/world-builder/tests/shell.test.ts` | "RST-17 adjacent columns, floors and ceilings share every opening vertex" |
| Explore the sloped terrace and hall by touch, keys or gamepad and compare crate and wall brightness at four views | `packages/examples-3d/sectors/tests/sectors.spec.ts` | "RST-22, RST-67, RST-68, RST-87 explore Lantern Hall" |
| Prepare and check a model through the CLI and MCP | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 and RST-83 prepare and check a model from both interfaces" |
| Estimate an asset without sending a request | `packages/tools/tests/features/assets/adapters/acquire.test.ts` | "T-5 planning makes no requests or writes and redacts the prompt" |
| Resume a paid generation from a checkpoint | `packages/tools/tests/features/assets/adapters/acquire.test.ts` | "T-10 a pending task resumes without a second submission" |
| Estimate and [generate a sign](../../packages/tools/README.md#find-or-generate-an-asset) as a PNG | `packages/tools/tests/features/assets/adapters/image.test.ts` | "AA-8 asset generate estimates the first built-in image adapter offline and saves its PNG" |
| [Generate and prepare a sprite](../../packages/tools/README.md#find-or-generate-an-asset) in a 2D game without a pack | `packages/tools/tests/features/assets/adapters/sprites.test.ts` | "AA-9 a 2D game without a pack prepares a cleared sprite and passes check" |
| Save a [vector sign](../../packages/tools/README.md#find-or-generate-an-asset) without preparing a raster image | `packages/tools/tests/features/assets/adapters/router.test.ts` | "Recraft saves a vector and reuses it without preparing, even with clearance" |
| Extract requested material maps from a PNG | `packages/tools/tests/features/assets/adapters/router.test.ts` | "PATINA needs --input before charging and delivers requested maps in brief order" |
| Generate [local material maps](../../packages/tools/README.md#run-a-local-asset-adapter) from a workflow | `packages/tools/tests/features/assets/adapters/local.test.ts` | "AA-13 ComfyUI fills a workflow and matches material maps before using unnamed nodes" |
| Convert a model to GLB | `packages/tools/tests/features/assets/adapters/local.test.ts` | "AA-13 Blender converts an input model in a private working directory" |
| Render a voice brief to WAV | `packages/tools/tests/features/assets/adapters/local.test.ts` | "AA-13 local speech sends the exact words to a program and reads its WAV" |
| Search for [CC0 assets](../../packages/tools/README.md#find-or-generate-an-asset) and prepare models, panoramas and textures | `packages/tools/tests/features/assets/adapters/stock.test.ts` | "AA-4 fetch prepares a licensed Poly Haven %s and passes check" |
| Fetch and prepare four CC0 material maps from one ambientCG archive | `packages/tools/tests/features/assets/adapters/stock.test.ts` | "AA-5 fetch prepares four licensed ambientCG maps and passes check" |
| Fetch and prepare a CC0 texture | `packages/tools/tests/features/assets/adapters/pipeline.test.ts` | "T-11 fetch prepares a licensed texture and passes check" |
| Run the same asset commands over MCP | `packages/tools/tests/features/assets/adapters/pipeline.test.ts` | "T-13 MCP runs the same fetch and generate commands as the CLI" |
| List project adapters and reject duplicates | `packages/tools/tests/features/assets/adapters/plugin.test.ts` | "T-16 project adapters appear once and duplicate names stop loading" |
| Combine material briefs and read individual requests | `packages/tools/tests/features/assets/adapters/brief-and-ledger.test.ts` | "AA-2 read one written brief or combine only the requested material maps" |
| Record the user license for local audio and resolve a relative SoundFont path | `packages/tools/tests/features/assets/adapters/audio.test.ts` | "local audio uses the user license and resolves the SoundFont from the project" |
| Generate and prepare an interface sound offline | `packages/tools/tests/features/assets/adapters/audio.test.ts` | "AA-11 synth prepares an interface WAV without a browser" |
| Refuse private adapter settings in a game | `packages/tools/tests/features/assets/adapters/settings.test.ts` | "T-3 automata check rejects private settings without echoing values" |
| Read the requested voice and texture options and the arguments for preparation | `packages/tools/tests/features/commands/packs.test.ts` | "AA-1 voice and texture briefs separate requests from preparation flags" |
| Brief an asset and follow the export commands | `packages/tools/tests/features/commands/packs.test.ts` | "RST-82 run a brief through CLI and MCP and follow its commands" |
| Check tracked asset provenance and metadata | `tests/no-content.test.ts` | "RST-84 listed, stripped and cleared models, pictures and sounds" |
| Validate a picture palette and locate errors by line. | `packages/world-builder/tests/picture-palette.test.ts` | "RST-109 one Resurrect 64 table and line-specific palette errors" |
| Prepare palette copies with `asset prepare --palette` and compare CLI and MCP output. | `packages/tools/tests/features/commands/packs.test.ts` | "RST-76 and RST-77 CLI and MCP picture switches agree" |
| Rebuild used material copies when a plan palette changes and remove obsolete copies. | `packages/world-builder/tests/build.test.ts` | "RF-8 environment build tracks palette changes, writes used materials once and retires old copies" |
| Choose the nearest colour in Oklab, preserve alpha and apply ordered dithering. | `packages/world-builder/tests/picture-palette.test.ts` | "RST-109 Oklab distance, first tie, ordered dither and alpha" |
| Constrain a character atlas to a custom palette | `packages/characters/tests/palette.test.ts` | "RST-110 custom colours constrain every authored texel and give identical figure bytes" |
| Bind the same palette art under both looks | `packages/examples-3d/looks/tests/looks.spec.ts` | 'RST-111 both looks bind the same material bytes on ' + backend |
| Prepare separate pre-filtered and palette textures | `packages/world-builder/tests/picture-palette.test.ts` | "RST-77 asset preparation keeps the Vintage copy separate from deterministic palette copies" |
| Compare the hall across backends in portrait and landscape | `packages/examples-3d/sectors/tests/sectors.spec.ts` | "RST-22 the true-colour hall agrees off edges in both orientations" |
| Prepare textures and check seams | `packages/world-builder/tests/prepare-picture.test.ts` | "RST-77 wrapped steps and deterministic Vintage colours" |
| Decode WebP and progressive JPEG with the installed browser | `packages/tools/tests/features/commands/packs.spec.ts` | "RST-81 WebP and progressive JPEG record browser versions and check exact bytes" |
| Clean a model and fit its collision shape | `packages/world-builder/tests/asset.test.ts` | "RST-32 the fitted box contains all corners of the prepared crate" |
| Preserve model bounds and UV seams while reducing triangles | `packages/world-builder/tests/levels.test.ts` | "RST-32 collapsed levels keep bounding extrema and both sides of UV seams" |
| Prepare two levels and 16 cutout views with depth | `packages/world-builder/tests/asset.test.ts` | "RST-94 every atlas cell contains a cutout and depth, and both levels reproduce" |
| Inspect a model and check sector budgets through CLI and MCP | `packages/tools/tests/features/commands/packs.test.ts` | "RST-2 and RST-83 prepare and check a model from both interfaces" |
| Start, adjust settings, pause and resume on `/looks/`. | `packages/examples-3d/looks/tests/looks.spec.ts` | 'RST-67, RST-68 explore the Vintage courtyard on ' + backend |
| Inspect a prepared crate through a full turn, cycle mesh and card distances, read budgets and toggle collision | `packages/examples-3d/props/tests/props.spec.ts` | "RST-67, RST-68 explore the quay crate" |
| Inspect a built Vintage plan at 640 × 360, shift one pixel and release the inspection stage | `packages/examples-3d/looks/tests/looks.spec.ts` | 'RST-67, RST-68 explore the Vintage courtyard on ' + backend |
| Orbit the Vintage courtyard and check scaling and opening seams | `packages/examples-3d/looks/tests/looks.spec.ts` | 'RST-67, RST-68 explore the Vintage courtyard on ' + backend |
| Block lamps behind walls and closed doors. Check that exposed paving darkens and reflects the sky while sheltered paving stays dry | `packages/3d/tests/vintage/vintage-environment.spec.ts` | "Walls and moving doors block light while roofs shelter rain" |
| Keep finish IDs stable across procedural materials and wear levels | `packages/3d/tests/vintage/core.test.ts` | "All finishes and three wear levels share stable material indices" |
| Check three passes at Medium, silhouette edges and bilinear scaling | `packages/3d/tests/vintage/vintage-atmospheres.spec.ts` | "RST-22, RST-26, RST-89 true colour, silhouettes and bilinear scaling on both backends" |
| Check frame stability in each atmosphere | `packages/3d/tests/vintage/vintage-atmospheres.spec.ts` | "RST-89 still and sliding frames in every atmosphere" |
| Change weather, freeze motion and switch looks | `packages/3d/tests/vintage/vintage-atmospheres.spec.ts` | "RST-25, RST-47, RST-60, RST-85, RST-114 weather, motion and look switching" |
| Light mesh and splat figures at a doorway | `packages/3d/tests/vintage/vintage-lights-shadows.spec.ts` | "Vintage courtyard lanterns light both figures and the shop on both backends" |
| Walk a compiled world through doors and steps | `packages/worlds/tests/features/built-world/world.test.ts` | "RST-19 a walker reaches each named sector across a door, sloped floor and step ramp" |
| Explain how to install a missing browser | `packages/tools/tests/features/commands/packs.test.ts` | "RST-90 a missing browser gives one installation sentence for inspection, measurement and decoding" |
| Every command works the same on the command line and as an MCP tool | `packages/tools/tests/features/commands/registry.test.ts` | "every command has a command-line test and an MCP test" |
| check: a game's mistakes (contrast, keys, words, skills) are named in plain words | `packages/tools/tests/features/check/check.test.ts` | "check: command line: a theme at 4.4 to 1 fails naming both colours, and 4.5 passes" |
| Check for copies when a manifest path changes | `packages/tools/tests/features/check/layout.test.ts` | "check identifies a copy even when the manifest lists the new path" |
| play: inputs and ticks play the game with no screen | `packages/tools/tests/features/commands/plays.test.ts` | "play: command line: inputs and ticks play the game with no screen and say where it ended" |
| record and replay: a kept play replays to the same end, and a change that moves it is named | `packages/tools/tests/features/commands/plays.test.ts` | "replay: command line: a change that moves where a play ends names that play" |
| content: lists each content file with its kind | `packages/tools/tests/features/commands/plays.test.ts` | "content: command line: each content file with its kind" |
| shot: a picture of the built game on a phone | `packages/tools/tests/features/commands/shot.spec.ts` | "shot: command line: a picture of the built game on a phone, once it reaches the tick" |
| smooth: a forced software renderer is "not measured", never a pass | `packages/tools/tests/features/commands/smooth.spec.ts` | "smooth: command line: a forced software renderer is "not measured", never a pass" |
| smooth: says which renderer it measured | `packages/tools/tests/features/commands/smooth.spec.ts` | "smooth says which renderer it measured: WebGL where the browser has no WebGPU" |
| link: a game with a mistake is refused before anything is made | `packages/tools/tests/features/commands/link.test.ts` | "link: command line: a game with a mistake is refused in plain words" |
| link: a file that looks like a key is refused, and the key is not printed | `packages/tools/tests/features/commands/link.test.ts` | "a file that looks like a key is refused, and the key is not printed" |

## Playing through the shell (`shell`)

| Journey | Test file | Test |
| --- | --- | --- |
| Join, change places, replay the inputs in Node and resume without a gamepad | `packages/shell/tests/journeys/join.spec.ts` | "Join, play, change places and lose a pad" |
| Take over a disconnected gamepad before resuming | `packages/shell/tests/journeys/join.spec.ts` | "An unseated gamepad can take over below the minimum" |
| Reclaim saved places | `packages/shell/tests/journeys/join.spec.ts` | "Continue matches a saved pad before filling the first gap and sitting out the third player" |
| Join and leave by touch and keep an accessible name on a gamepad-only place | `packages/shell/tests/journeys/join.spec.ts` | "A touch joins, readies, hints on an open place and holds to leave" |
| Page whole multiplayer hints | `packages/shell/tests/journeys/join-controls.spec.ts` | "Portuguese hints page whole actions on a narrow multiplayer strip" |
| Keep gamepad movement read-only and show keyboard focus on multiplayer buttons | `packages/shell/tests/journeys/join-controls.spec.ts` | "Seated pad movement stays read-only and multiplayer buttons show keyboard focus" |
| Remap a player's controls | `packages/shell/tests/journeys/join-controls.spec.ts` | "Controls refuse another player’s key and keep a new key with its set" |
| Players join and ready before the countdown | `packages/shell/tests/features/seats/seats.test.ts` | "every taken place must be ready and the minimum met before 3, 2, 1 and start" |
| Continue keeps each saved device with its place | `packages/shell/tests/features/flow/saved-seats.test.ts` | "saved devices travel with the slot outside the hashed state, including gaps and old saves" |
| An unseated device can take over an unplugged gamepad | `packages/shell/tests/features/seats/seats.test.ts` | "Players restores a pad or lets a free device take over without starting a count" |
| Four players have distinct marks and colours | `packages/shell/tests/features/theme/palettes.test.ts` | "L9: four marks and game colours clear the page, button and unchanged held button in every palette" |
| Splash to menu to play to pause to menu, then a win and a lose | `packages/shell/tests/journeys/shell.spec.ts` | "splash to menu to play to pause to menu, then a win and a lose" |
| Every setting by touch, pad or keys alone, kept after a reload | `packages/shell/tests/journeys/settings.spec.ts` | "every setting by ${way} alone, kept after a reload" |
| An arrow pressed the moment a screen opens is kept | `packages/shell/tests/journeys/settings.spec.ts` | "an arrow pressed the moment a screen opens is kept" |
| A pad press on the first frame after a screen opens is kept | `packages/shell/tests/journeys/settings.spec.ts` | "a pad press on the first frame after a screen opens is kept" |
| On the splash any key skips it | `packages/shell/tests/journeys/files.spec.ts` | "on the splash any key skips it, even before anything has been focused" |
| A splash can hold its skip, saying nothing of skipping until it can | `packages/shell/tests/journeys/splash.spec.ts` | "17: the splash cannot be skipped for 2 s and says nothing of skipping; then it can, and it says so" |
| A pad button does not skip a held splash | `packages/shell/tests/journeys/splash.spec.ts` | "17: a pad button does not skip the held splash; after 2 s it does" |
| A held splash still moves on by itself | `packages/shell/tests/journeys/splash.spec.ts` | "17: left alone, the held splash moves on by itself at 4 s, not before" |
| The strip shows Skip only once the splash can be skipped | `packages/shell/tests/journeys/splash.spec.ts` | "17: the strip's Skip hint shows only once the splash can be skipped" |
| After the splash moves on by itself, Enter starts the game | `packages/shell/tests/journeys/splash.spec.ts` | "18: the splash moves on by itself; on a device with keys Enter then starts the game at once" |
| Every button is big enough, named, labelled and shows its focus | `packages/shell/tests/journeys/access.spec.ts` | "criterion 2: every button on every screen is 44 by 44 or more, named, labelled and shows its focus" |
| The sound sliders set the volumes, and Mute sets everything to 0 | `packages/shell/tests/journeys/access.spec.ts` | "criterion 4: the sound sliders set the volumes, and Mute sets everything to 0" |
| A remapped key still works after a reload, and tap holds an action | `packages/shell/tests/journeys/access.spec.ts` | "criterion 5: Jump remapped to J still works after a reload, and set to tap a single press holds it" |
| With no save yet, the menu brings a save in from a file, and Continue plays it | `packages/shell/tests/journeys/access.spec.ts` | "on a device with no save yet, the menu brings in a save from a file, and Continue plays it" |
| With keys, the controls screen starts on its first part, the Your keys heading | `packages/shell/tests/journeys/access.spec.ts` | "with keys, the controls screen starts on its first part, the Your keys heading, and the move panel on its first step" |
| A save comes back after a reload and through a file; a broken file is told plainly | `packages/shell/tests/journeys/access.spec.ts` | "criterion 7: a save comes back the same after a reload and through a file; a broken file is told plainly" |
| The autosave is written when the page is hidden in play, never after a win or lose | `packages/shell/tests/journeys/access.spec.ts` | "the autosave is written when the page is hidden in play, never once the game is won or lost" |
| Two players move with their own keys | `packages/shell/tests/journeys/access.spec.ts` | "criterion 10: two players move with their own keys and have different marks" |
| A pad that goes away pauses the game and says whose it was | `packages/shell/tests/journeys/access.spec.ts` | "review focus 3: a pad that goes away pauses the game and says whose it was; keys take over at once" |
| The on-screen controls hide for keys, come back on a touch, and move by dragging | `packages/shell/tests/journeys/access.spec.ts` | "the on-screen controls hide when keys are used, come back on a touch, and move by dragging" |
| The test game plays by touch: the stick walks and the Jump button jumps | `packages/shell/tests/journeys/inputs.spec.ts` | "the test game plays by touch: the stick walks the square and the Jump button jumps" |
| The test game plays by pad: the left stick walks and A jumps | `packages/shell/tests/journeys/inputs.spec.ts` | "the test game plays by pad: the left stick walks the square and A jumps" |
| The test game plays by keys: the arrows walk and Space jumps | `packages/shell/tests/journeys/inputs.spec.ts` | "the test game plays by keys: the right arrow walks the square and Space jumps" |
| The test game plays by mouse and Mac trackpad, and the page neither scrolls nor zooms | `packages/shell/tests/journeys/inputs.spec.ts` | "the test game plays by mouse and trackpad: a two-finger scroll walks, a right click or Control and a click jumps, and the page neither scrolls nor zooms" |
| An action remapped to a mouse button plays that way after a reload, and the controls go back | `packages/shell/tests/journeys/inputs.spec.ts` | "Jump remapped with the mouse to a middle click plays that way, and the controls go back, after a reload too" |
| A game opened with the pad's A on "New game" starts with nothing pressed | `packages/shell/tests/journeys/inputs.spec.ts` | "a game opened with the pad's A on the New game button starts with nothing pressed, and A jumps once it is pressed again" |
| A game opened with Enter on "New game" starts with nothing pressed, even with Jump on Enter | `packages/shell/tests/journeys/inputs.spec.ts` | "a game opened with Enter on the New game button starts with nothing pressed, even with Jump on Enter, and Enter jumps once it is pressed again" |
| A key held from play through a pause from the pause button keeps working after the resume | `packages/shell/tests/journeys/inputs.spec.ts` | "Space held through a pause from the pause button keeps jumping after the resume, though the key repeats on the menu" |
| A button given one of move's arrows swaps with it, and the arrow goes back once the button has another key | `packages/shell/tests/journeys/inputs.spec.ts` | "Jump given the left arrow swaps with move: Space walks left, the right arrow still walks right, and the arrow goes back once Jump has another key" |
| After a swap, move's keys fit inside their row in Spanish at the biggest text (phone, tablet, computer) | `packages/shell/tests/journeys/inputs.spec.ts` | "after a swap, move's keys fit inside their row in Spanish at the biggest text" |
| The touch stick held when the game is lost and let go there does not keep walking after Try again (phone, tablet) | `packages/shell/tests/journeys/inputs.spec.ts` | "a finger on the touch stick when the game is lost, let go on that screen, does not keep walking after Try again" |
| The touch stick held when the game is paused and let go there does not keep walking after Resume (phone, tablet) | `packages/shell/tests/journeys/inputs.spec.ts` | "a finger on the touch stick when the game is paused, let go on the pause menu, does not keep walking after Resume" |
| A finger on the game that the browser cancels stops walking the square (phone, tablet) | `packages/shell/tests/journeys/inputs.spec.ts` | "a finger on the game that the browser takes back (a cancel, not a lift) stops walking the square" |
| A finger on the game when the page loses focus stops walking the square (phone, tablet) | `packages/shell/tests/journeys/inputs.spec.ts` | "a finger on the game when the page loses focus stops walking the square" |
| Every Accessibility preset works by touch, pad or keys alone, can be changed after, is kept and goes back off | `packages/shell/tests/journeys/presets.spec.ts` | "every Accessibility preset by ${way} alone works, can be changed after, is kept, and goes back off" |
| Watch recorded dialogue without taking focus | `packages/shell/tests/journeys/replay.spec.ts` | "C56: recorded talk commands advance a read-only box to the same outcome" |
| Scroll dialogue with the right stick | `packages/shell/tests/journeys/cues.spec.ts` | "C84 C94: right stick scrolls the short dialogue without moving choices or Pause" |
| Take turns in couch dialogue | `packages/shell/tests/journeys/join.spec.ts` | "C48 C102: one couch box moves from P1 to P2" |
| Keep room dialogue local | `packages/shell/tests/journeys/online.spec.ts` | "C48: each room member sees only their own talk" |
| Keep speech and captions on the game clock | `packages/shell/tests/journeys/cues.spec.ts` | "C51 C86 C99: game speech reads the speaker once and subtitles survive a ten second pause" |
| Advance a dialogue once per press and focus a closed choice | `packages/shell/tests/journeys/cues.spec.ts` | "C44 C82 story commands by ${way}" |
| Keep dialogue and subtitle previews readable at each contrast | `packages/shell/tests/journeys/cues.spec.ts` | "C52 C57: subtitle sample, live words and choices at contrast ${contrast}, level ${level}" |
| Wait for room above the pads and below the HUD | `packages/shell/tests/journeys/cues.spec.ts` | "C93: Small waits for space and returns at the same size when the box grows" |
| Give priority to menu speech and keep the newest talk | `packages/shell/tests/features/speech/speech.test.ts` | "C54: speech keeps the newest talk, bounds game lines and ignores cancelled callbacks" |
| Draw only the first local talk | `packages/shell/tests/features/game-port/port.test.ts` | "C48: show the lowest local talk and exclude remote holds and presses" |
| Menus are read out loud, in the language chosen | `packages/shell/tests/journeys/cues.spec.ts` | "with Read menus out loud, each screen title and each part with the focus is said, in the language chosen" |
| A game cue is shown as words, played as a sound and said, each only when on | `packages/shell/tests/journeys/cues.spec.ts` | "a caught star is shown as words, played as a sound and said, each only when it is turned on" |
| With every cue off, a game cue shows, plays and says nothing | `packages/shell/tests/journeys/cues.spec.ts` | "with every cue turned off, a caught star shows no words, plays no sound and says nothing" |
| Helper sounds tick on a move, sound on a press and on Back | `packages/shell/tests/journeys/cues.spec.ts` | "with Helper sounds, moving along a screen by keys ticks, a press plays its note, and Back plays its own" |
| A held arrow on a menu moves once, waits, then repeats until let go | `packages/shell/tests/journeys/menus.spec.ts` | "holding an arrow on a menu moves once, waits, then keeps moving until it is let go" |
| A held d-pad on a menu moves once, waits, then repeats until let go | `packages/shell/tests/journeys/menus.spec.ts` | "holding the d-pad on a menu moves once, waits, then keeps moving until it is let go" |
| The right stick scrolls a long list and stops when let go | `packages/shell/tests/journeys/menus.spec.ts` | "the right stick scrolls a long list down and back up, and stops when it is let go" |
| A screen that opens takes the focus quietly; only the player's moves tick, by keys | `packages/shell/tests/journeys/menus.spec.ts` | "a screen that opens takes the focus quietly; only the player moving it ticks, by keys" |
| A screen that opens takes the focus quietly; only the player's moves tick, by pad | `packages/shell/tests/journeys/menus.spec.ts` | "a screen that opens takes the focus quietly; only the player moving it ticks, by pad" |
| A stick held while walking leaves the focus on Resume when the game pauses | `packages/shell/tests/journeys/menus.spec.ts` | "a stick held while walking does not run the focus off Resume when the game pauses" |
| The language the player picks survives a reload | `packages/shell/tests/journeys/files.spec.ts` | "the language the player picks survives a reload, and every screen speaks it" |
| A hidden page pauses play and comes back with no burst of ticks | `packages/shell/tests/journeys/files.spec.ts` | "a hidden page stops the game, pauses play, and comes back with no burst of missed ticks" |
| In play, the Time chip counts down and the picture changes, seen 3 seconds apart | `packages/shell/tests/journeys/live.spec.ts` | "in play, the Time chip counts down and the picture changes, seen 3 seconds apart" |
| A frame that comes 2 seconds late runs at most the core cap of steps | `packages/shell/tests/journeys/loop.spec.ts` | "in a shell game, a 2-second gap runs at most the core cap of steps" |
| A game hears pause, resume, win, lose and a lost pad on the shell events, in order | `packages/shell/tests/journeys/events.spec.ts` | "a game hears pause, resume, win, lose and a lost pad on the shell events, in order" |
| After a tick failure, "Try again" takes focus and Enter or gamepad A restarts play | `packages/shell/tests/journeys/shell.spec.ts` | "after a tick failure, Try again has first focus and one press restarts play" |
| When the game fails in its own code, the menus still work | `packages/shell/tests/journeys/files.spec.ts` | "when the game fails in its own code the menus, settings and Continue still work" |
| The test game, built with an ECS world and systems, plays, is saved by hand from pause and loads to the same hash | `packages/shell/tests/journeys/things.spec.ts` | "C2: things move by a query, are saved by hand from pause, and come back after a reload with the same hash" |
| An arrow key tapped on a menu does not move the player when play starts | `packages/shell/tests/journeys/things.spec.ts` | "an arrow key tapped on the menu is the menu’s: the square does not move when play starts" |
| A key pressed as play begins, before its first tick, still moves the player | `packages/shell/tests/journeys/things.spec.ts` | "a key pressed once play has begun, before its first tick, is the game’s; one tapped on the menu is not" |
| Holding a direction walks the square to the edge of the picture and no further | `packages/shell/tests/journeys/things.spec.ts` | "the test game keeps the square in the picture when right, then down, is held" |
| The test game keeps its stars and players as entities and only its score, time and episode in its store | `packages/shell/tests/journeys/things.spec.ts` | "FI-3: the stars and the players are entities; the store keeps only the score, the time and the episode" |
| The HUD shows each value from the game's store the frame it changes | `packages/shell/tests/journeys/things.spec.ts` | "C4: the HUD shows each value the frame it changes, from setKey or in place, and is not set again for nothing" |
| Time stays clear of Stars, a top-right count and Pause on a narrow phone | `packages/shell/tests/journeys/hud-count.spec.ts` | "10c-hud: Time clears Stars, a right count and Pause at 360 by 640, text ${textSize}" |
| At 360 by 640 and in short game boxes, HUD chips clear Time, close touch targets keep 44 px each and Hold clears the drawings and buttons in English and Spanish | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a HUD and Hold clearance at ${width} by ${height}, ${language}, text ${textSize}" |
| Standing by a thing you can use shows its marker and a button for it; a tap does it; walking away leaves nothing drawn | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 9: standing by the chest, its marker and its button show; a tap does it; walking away removes both" |
| Every one of a thing's seven actions is done by keys (Use and Next), by a pad and by its buttons | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 10a: every one of the chest's seven actions is done by ${way}" |
| With two or three things in reach the nearer is first; Next or a tap on a ring reaches the others | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 10b: two and three things right by each other, reached by ${way}" |
| Holding Next jumps to the next thing from any action, its ring filling while it is held | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 10b: holding Next jumps to the next thing from any action; a ring fills while it is held" |
| Holding Use fills the ring on a hold action; letting go early empties it and nothing happens | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 11: holding Use fills the ring on "Open"; letting go early empties it and the chest stays shut" |
| With Less motion on the hold ring still fills and nothing else on the bar moves | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 11: with Less motion on the ring still fills, and nothing else on the bar moves" |
| A screen reader hears the thing and its actions once, then the lit one as it changes, in English and Spanish | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 9: a screen reader hears the thing and its actions once, then the lit one when it changes (${language})" |
| A round played by touch on a sideways phone replays on a computer to the same hash, with no hint drawn | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criteria 9 and 10a: a round played by touch in the 212 px box replays in the computer's box to the same hash, with no hint drawn" |
| A save and a load with the second thing lit keep it lit | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criterion 10b: a save and a load with the second thing lit keep it lit" |
| Action pills keep 8 px between their outlines and painted touch rings. The buttons and a HUD count sit whole inside the box and meet no HUD chip, control, marker or each other, at each size, text size, letters and language | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a criteria 10 and 12 measured: ${actions} actions, ${size} box, ${language}" |
| In 640 × 183 and 640 × 212 boxes, a pop-up waits while things are in reach on touch and keyboard, then shows for five seconds after walking away or pausing | `packages/shell/tests/journeys/action-hints.spec.ts` | "10a-pp: a pop-up waits for the chest, sign and action buttons" |
| A HUD count shows filled pictures and outlines for the rest, and is read as "Stars 1 of 3" | `packages/shell/tests/journeys/hud-count.spec.ts` | "12: a count of 3 shows outlines, fills one as a star is caught, and is read as "Stars 1 of 3"" |
| Past 5 in all a HUD count shows one picture and the number | `packages/shell/tests/journeys/hud-count.spec.ts` | "12: past 5 in all a count shows one picture and the number" |
| A HUD text shows ticks as time (1:05) and a number as the language writes it (12,500 or 12.500) | `packages/shell/tests/journeys/hud-count.spec.ts` | "13: ticks show as time and a number as the language writes it (${language})" |
| A HUD number changes with the language at once when it is picked mid-round | `packages/shell/tests/journeys/hud-count.spec.ts` | "13: a number chip changes with the language at once, picked from the pause menu mid-round" |
| automata check names a HUD count's wrong icon or "of" with its file and line | `packages/tools/tests/features/check/hud-count.test.ts` | "a count with an icon the shell does not draw is named, with the four it does" |
| ?debug shows the things in the world and the time of each group and set | `packages/shell/tests/journeys/things.spec.ts` | "C6 and C16: ?debug shows the entity count, each group’s time and each set’s time" |
| An action takes up to three keys, each one plays, and a line says what each change did | `packages/shell/tests/journeys/remap-extras.spec.ts` | "1, 2, 4: Jump takes a second and a third key, each jumps, and the line says what each change did" |
| One action is put back on its own, and an action it took a key from gets it back | `packages/shell/tests/journeys/remap-extras.spec.ts` | "3: "Put Jump back" puts back only Jump, and Move takes its own key back from Jump" |
| Each row's reset icon sits at the row's right end, on its name's line, in English and Spanish | `packages/shell/tests/journeys/remap-extras.spec.ts` | "3: each row's reset icon sits at the row's right end, on its name's line (${language}, text ${textSize})" |
| While an action waits, Escape leaves it and Tab is refused in words | `packages/shell/tests/journeys/remap-extras.spec.ts` | "5: while Jump waits, Escape leaves it as it was and stays, Tab is refused and it keeps waiting" |
| A firm stick push binds an action; drift and a stick already pushed never do | `packages/shell/tests/journeys/remap-extras.spec.ts` | "5, 6: on a pad, Start is refused, B leaves it, and a firm stick push from rest binds while drift never does" |
| The Controls screen flips through ready-made layouts and uses one, kept after a reload | `packages/shell/tests/journeys/layouts.spec.ts` | "8, 9: the picker flips the layouts with a preview, and "Use this layout" gives player 1 its keys, after a reload too" |
| Easier: one press keeps an action on, the next turns it off | `packages/shell/tests/journeys/layouts.spec.ts` | "10: under Easier one press of Space keeps Jump on and the next turns it off" |
| On a phone the picker leaves out key-only layouts and shows no key caps | `packages/shell/tests/journeys/layouts.spec.ts` | "8: on a phone with no keys the picker leaves out the layout that only changes keys, and shows no key caps" |
| A screen's parts follow the devices: no keys or pad part on a phone, no touch part on a computer | `packages/shell/tests/journeys/device-sections.spec.ts` | "7: a small phone with no pad sees no key caps and no pad part; a computer sees no touch part" |
| A pad part comes and goes with the pad, and the focus is kept | `packages/shell/tests/journeys/device-sections.spec.ts` | "7: the pad part comes within a second of the pad, goes within a second of it going, and the focus is kept" |
| The on-screen buttons fade when left alone, come back at a touch, and show as strongly as the slider says | `packages/shell/tests/journeys/touch-editor.spec.ts` | "12, 13: in play the buttons fade to 30% two seconds after a touch and come back at the next, at their own strength" |
| The on-screen buttons' editor snaps to a grid, keeps nothing until Save, and sets tap per button | `packages/shell/tests/journeys/touch-editor.spec.ts` | "14, 15: the editor snaps to a grid, Cancel keeps nothing, Save keeps the layout and the tap of one button" |
| The browser's Back goes back one step at a time, pauses play, and leaves the page from the first screen | `packages/shell/tests/journeys/back.spec.ts` | "16: Back goes back one screen per press, pauses play, leaves a waiting action, and leaves the page from the menu" |
| A game that turns the Back gesture off leaves the page history alone | `packages/shell/tests/journeys/back.spec.ts` | "16: with "backGesture": false the shell pushes nothing, so Back leaves the page at once" |
| In a frame the shell leaves the page history alone | `packages/shell/tests/journeys/back.spec.ts` | "16: inside a frame the shell leaves the page history alone" |
| The next episode fades to its own music, menus keep it, and a save brings its own track back, after a reload too | `packages/shell/tests/journeys/sound.spec.ts` | "episode two fades to its own track, menus keep it, a save from episode one brings its track back, also after a reload" |
| A burst of effects never has more than 16 playing, and the music and wind are never stopped for room | `packages/shell/tests/journeys/sound.spec.ts` | "5: a burst of 40 effects never has more than 16 playing at once" |
| Playing a frame's sounds stays under 1 ms, and the test game's sound files stay small | `packages/shell/tests/journeys/sound.spec.ts` | "12: playing a frame's list of 64 asks takes under 1 ms at the median of 100 frames" |
| The test game sound files stay under 400,000 bytes | `packages/shell/tests/journeys/sound.spec.ts` | "12: the test game sound files together stay under 400,000 bytes" |
| The Background sound slider by touch, keys or a pad sets its own bus; Mute silences it | `packages/shell/tests/journeys/sound.spec.ts` | "alone sets its own bus, and Mute silences it with the rest" |
| The Sound screen fits at every size, text size and language, with the letters on and off | `packages/shell/tests/journeys/sound.spec.ts` | "9: at each size, text size and language, with the letters on and off, no row is cut, short or overlapping, and Back is reached" |
| The Sound screen in an example's short box shows a whole row and Back | `packages/shell/tests/journeys/sound.spec.ts` | "9: in the example's short box (640 by 360, the game's box 212 px tall), a whole row shows and Back is in view" |
| Before the first press music waits and effects are dropped | `packages/shell/tests/journeys/sound.spec.ts` | "11: before the first press music and wind wait and effects are dropped; at the press they start from the beginning" |
| A sound file that is slow does not hold the game up, and plays once it arrives | `packages/shell/tests/journeys/sound.spec.ts` | "edge case: a sound file that never answers does not hold the game up, and plays from when it arrives" |
| A second track that fails keeps the first playing and is named once; nothing is fetched offline | `packages/shell/tests/journeys/sound.spec.ts` | "edge case: a second track that fails keeps the first playing, says so once by name, and nothing is fetched offline" |
| A slider is a loudness: 0 silent, 100 full, the same step in decibels | `packages/shell/tests/features/sound/sound.test.ts` | "a slider sets a loudness, not a linear gain: 0 is silent, 100 is full, and each step is the same change in decibels" |
| Music fades between tracks on real gain nodes | `packages/core/tests/features/audio/audio.spec.ts` | "criterion 8: music fades in on its own gain node, and a new track fades the old one out" |
| The same track asked every frame is one copy; resume starts where it was | `packages/core/tests/features/audio/audio.spec.ts` | "criteria 2 and 3: the same track asked every frame makes one copy; resume starts where it was" |
| 40 effects at once leave 16 playing, each a little higher or lower | `packages/core/tests/features/audio/audio.spec.ts` | "criteria 5 and 7: 40 effects at once leave 16 playing, each a little higher or lower; pitch 0 is none" |
| A track that is not loaded keeps what plays and warns once | `packages/core/tests/features/audio/audio.spec.ts` | "criterion 10: a track that is not loaded plays nothing, keeps what plays, and warns once naming it" |
| Before the first press music waits; effects are dropped (core) | `packages/core/tests/features/audio/audio.spec.ts` | "criterion 11: before the first press music waits and starts from its beginning; effects are dropped" |
| Route a voice through custom buses and keep legacy samples | `packages/core/tests/features/audio/sources.spec.ts` | "the original four buses keep their samples and a voice follows every gain and slider to master" |
| Replay a weighted sound pool without repeating an entry | `packages/core/tests/features/audio/sources.spec.ts` | "four weighted footsteps replay with identical pitch and gain across batched ticks and leave the hash alone" |
| Crossfade nested playlists and loop them | `packages/core/tests/features/audio/sources.spec.ts` | "nested playlists crossfade in sequence or seeded shuffle and loop across the last seam" |
| Mute background tracks through ambience | `packages/core/tests/features/audio/sources.spec.ts` | "background tracks follow the ambience slider unless a sound names its own bus" |
| Export background tracks through ambience | `packages/shell/tests/features/mixdown/mixdown.spec.ts` | "video mixdown respects the background slider and explicit track buses" |
| Export replay audio through custom buses | `packages/shell/tests/features/mixdown/mixdown.spec.ts` | "video mixdown renders a pool through the saved sliders and custom bus chain" |
| Export a pool of one-shots and loops | `packages/shell/tests/features/mixdown/mixdown.spec.ts` | "a mixed pool plays its one-shot once and keeps only one copy of the next looping pick" |
| [Resume a track in a replay](../examples/resume-stems.md) | `packages/shell/tests/features/mixdown/mixdown.spec.ts` | "resuming synchronized music continues both stems at their saved sample" |
| Check audio routing and sound references | `packages/tools/tests/features/check/audio.test.ts` | "check rejects unknown buses, empty lists, missing sounds and mixed source cycles" |
| Background sound plays on its own bus | `packages/core/tests/features/audio/audio.spec.ts` | "criterion 4: background sound plays on its own bus and never touches the music" |
| A change of music mid-fade never jumps | `packages/core/tests/features/audio/director.test.ts` | "criterion 1: a change mid-fade starts from the levels as they are, with no jump" |
| A track can resume where it was | `packages/core/tests/features/audio/director.test.ts` | "criterion 3: a track can resume where it was, wrapped to its length; without resume it starts again" |
| The same sound twice within 0.1 s plays once | `packages/core/tests/features/audio/voices.test.ts` | "criterion 6: the same sound again within 0.1 s is dropped; at 0.1 s it plays" |
| The camera turns 3D sounds in stereo and places elevated marks on the ring | `packages/3d/tests/features/sound.spec.ts` | "CAM-50 to CAM-52 the last camera drives stereo, listener overrides and elevated marks" |
| Sound never changes the game state, its hash or its replay | `packages/core/tests/features/audio/queue.test.ts` | "criterion 7: a game playing 50 sounds a step has the same state hash and replay as one playing none" |
| Two games never share their music or background sound | `packages/core/tests/features/context/apart.test.ts` | "two games never share their music or background sound" |
| Back to a screen puts the focus where you were, two levels deep | `packages/shell/tests/journeys/menus-help.spec.ts` | "Back to a screen puts the focus where you were, by" |
| A part given back in a short box is scrolled clear of the list's fade | `packages/shell/tests/journeys/menus-help.spec.ts` | "a part given back in a short box at the biggest text size is whole and clear of the fade" |
| A pad press after a mouse move hides the arrow at once | `packages/shell/tests/journeys/menus-help.spec.ts` | "a pad press after a mouse move hides the arrow at once" |
| Pause opened fresh from play starts on its first part | `packages/shell/tests/journeys/menus-help.spec.ts` | "pause opened fresh from play starts on its first part" |
| In play the mouse arrow hides, and shows when the mouse moves | `packages/shell/tests/journeys/menus-help.spec.ts` | "in play the mouse arrow hides after a key or a still mouse, and shows when it moves" |
| Leaving the window pauses play on a computer, saving nothing | `packages/shell/tests/journeys/menus-help.spec.ts` | "on a computer, leaving the window pauses play and saves nothing" |
| A game can turn pausing when the window is left off | `packages/shell/tests/journeys/menus-help.spec.ts` | "a game that turns it off in its page file goes on playing" |
| On a touch screen, leaving the window changes nothing, even after a mouse | `packages/shell/tests/journeys/menus-help.spec.ts` | "on a touch screen, leaving the window changes nothing" |
| The controls strip follows the dyslexia-friendly letters | `packages/shell/tests/journeys/letters.spec.ts` | "22: the controls strip is in OpenDyslexic with the letters on, and in Noto Sans without" |
| With the letters on, colour names keep to one line where they fit and stay whole where not | `packages/shell/tests/journeys/letters.spec.ts` | "22: with the letters on, each colour name is on one line where it fits and whole where not" |
| Under "Tap to try" a floating bar says what comes first (a question, or the first screen), clear of the words | `packages/shell/tests/journeys/controls-banner.spec.ts` | "the floating bar says what comes first" |
| Watch the replay from the win screen by touch, keys or a pad: it plays the round, obeys each command and closes back to the win screen | `packages/shell/tests/journeys/replay.spec.ts` | "the replay opens from the win screen, shows the round, obeys each command and closes" |
| The browser's Back closes a replay, and the flow stays put while it shows | `packages/shell/tests/journeys/replay.spec.ts` | "the browser's Back closes a replay, and the flow does not move while it shows" |
| The replay clock and slider round down to whole seconds and the clock shows hours from one hour | `packages/shell/tests/features/replay/viewer.test.ts` | "the replay clock and slider count only whole seconds, with hours from an hour" |
| A saved picture has the same time as the replay bar, with hyphens between hours, minutes and seconds | `packages/shell/tests/features/film/plan.test.ts` | "a picture adds the moment, as the bar reads it" |
| Saved video follows the moving player through the final tick | `packages/shell/tests/journeys/save-replay.spec.ts` | "the film camera makes the whole round a video" |
| A replay's line has a dot for each checkpoint; watching writes no save, plays sounds at Normal only and leaves the music | `packages/shell/tests/journeys/replay.spec.ts` | "a dot for each star caught; a replay writes no save" |
| A jump in a replay lands at once (under 100 ms on a computer) | `packages/shell/tests/journeys/replay.spec.ts` | "a jump lands in under 100 ms at the median of 20" |
| A round played at a slower Game speed plays back the same | `packages/shell/tests/journeys/replay.spec.ts` | "a round played at 70% Game speed plays back to the same hash" |
| A replay left when the page hides comes back paused where it was | `packages/shell/tests/journeys/replay.spec.ts` | "a page hidden 2 s into a replay comes back paused" |
| A replay needs no network | `packages/shell/tests/journeys/replay.spec.ts` | "offline after the start, a round is played, watched with two jumps and closed" |
| Dragging the replay's line ends where the finger last was, even let go outside or taken by the browser | `packages/shell/tests/journeys/replay.spec.ts` | "a drag let go outside the bar, or taken by the browser" |
| Read replay marks, change speed and save inside the safe area | `packages/shell/tests/journeys/ui-v2-replay.spec.ts` | "replay controls, checkpoints and saving stay clear across themes" |
| The replay bar never covers the picture and is whole, in every size and language | `packages/shell/tests/journeys/replay.spec.ts` | "the bar never covers the picture and is whole" |
| Game speed slows play to the pace picked | `packages/shell/tests/journeys/game-speed.spec.ts` | "ticks per 3 s of capped frame time" |
| Menus keep their own speed at any Game speed | `packages/shell/tests/journeys/game-speed.spec.ts` | "the pause card comes in as fast at 50% as at 100%" |
| Game speed changes no state: the same inputs give the same game, and a save loads the same at any speed | `packages/shell/tests/journeys/game-speed.spec.ts` | "the same inputs give the same state at 50% as at 100%" |
| A game that offers no Game speed always runs at 100% | `packages/shell/tests/journeys/game-speed.spec.ts` | "a game that lists no Game speed slider runs at 100% whatever is kept" |
| An episode's files are read when it is played, once, and never before | `packages/shell/tests/journeys/episode-files.spec.ts` | "level-2.json is fetched only when episode two is played, then never again" |
| With a save in episode two, the menu reads its files quietly and Continue shows no loading screen | `packages/shell/tests/journeys/episode-files.spec.ts` | "with a save in episode two, the menu reads level-2.json before Continue" |
| The menu's likely pick plays within 2 frames of its press | `packages/shell/tests/journeys/preload.spec.ts` | "a guessed pick plays within 2 frames of its press" |

## Changing a game's files (`shell`, `core`)

| Journey | Test file | Test |
| --- | --- | --- |
| Changing the menu or the hud file changes the game, with no build | `packages/shell/tests/journeys/files.spec.ts` | "changing the menu or the hud file changes the game, with no build" |
| Changing the flow file changes where the player goes | `packages/shell/tests/journeys/files.spec.ts` | "changing the flow file changes where the player goes" |
| A mistake in a screen file is written on the page with its file, line and a fix | `packages/shell/tests/journeys/files.spec.ts` | "a mistake in a screen file is written on the page with its file, line and a fix, and no game starts" |
| A flow that points at a missing screen says which | `packages/shell/tests/journeys/files.spec.ts` | "a flow that points at a screen it does not have says which, and no game starts" |
| A mistake in a listed file names the file, the line and the fix | `packages/core/tests/features/content/load.test.ts` | "a mistake in a listed file names the file, the line and the fix" |
| Build a game from shared things and starting values | `packages/core/tests/features/engine/definition.test.ts` | "a definition builds a reusable plan and restores named things and started values together" |
| Report nested state changes on their exact tick | `packages/core/tests/features/engine/definition.test.ts` | "the change log keeps each tick and nested path even when commands run before systems" |
| Run systems in order from startup through drawing | `packages/core/tests/features/engine/engine.test.ts` | "the four schedules respect phases, constraints, registration order and conditions" |
| Keep inputs, effects and saved objects separate across runs | `packages/core/tests/features/engine/engine.test.ts` | "simulations share a plan but own their inputs, effects, saved objects and caches" |
| Replay the same inputs through either engine interface | `packages/core/tests/features/engine/determinism.test.ts` | "the old calls and explicit simulation match the seeded parent hashes at every checkpoint" |
| Rebuild caches between ticks when content changes | `packages/core/tests/features/engine/determinism.test.ts` | "swapping content drops caches before observers and never changes files inside a tick" |
| Read a frozen file by kind and id or by id alone | `packages/core/tests/features/content/content-set.test.ts` | "typed and legacy reads share one deeply frozen value with schema defaults" |
| Find the closest file names within a kind | `packages/core/tests/features/content/content-set.test.ts` | "an unknown id suggests the nearest names of the requested kind" |
| Keep earlier content revisions readable across edits | `packages/core/tests/features/content/content-set.test.ts` | "a failed edit keeps the set and a good edit leaves previous revisions readable" |
| Content files are JSON only: a listed file that is not is named, with the JSON file to write instead | `packages/core/tests/features/content/load.test.ts` | "a listed file that is not JSON is named with the JSON file to write instead" |
| An old file is upgraded to the current format, and a newer one is refused | `packages/core/tests/features/upgrade/upgrade.test.ts` | "a file from a newer version is refused" |
| A content file in an older format is read forward and stays as it is on disk | `packages/core/tests/features/content/formats.test.ts` | "an older format is read forward one step at a time, and the newest one is read as it is" |
| A content file from a newer version is refused with its line and what to do | `packages/core/tests/features/content/formats.test.ts` | "a newer format is refused on its own line before anything else is said" |
| Save a game's older files in the newest formats, with the same bytes on every machine | `packages/tools/tests/features/check/write.test.ts` | "check --write saves older files in the newest format, the same way twice, and then has nothing to save" |
| Report a content file that is not in the standard form, on its first line that differs | `packages/tools/tests/features/check/write.test.ts` | "check names the first line that is not in the standard form, and --write saves only that file" |
| Change one value and see one changed line | `packages/tools/tests/features/check/write.test.ts` | "one changed field is one changed line, and Windows line ends from Git are not a change" |
| Keep a game's play and content hash when its files are saved in the standard form | `tests/content-parity.test.ts` | "%s keeps its bytes, its content hash and its play when its files are saved" |
| Undo an edit exactly, whatever kind of file it changed | `tests/content-edits.test.ts` | "the laws of edits hold for %s files" |
| See a conflict when somebody else changed the same place | `tests/content-edits.test.ts` | "two people who edit one %s file keep both edits or see a conflict" |
| Paint in one new block of tiles together | `packages/core/tests/features/edits/transactions.test.ts` | "two people make one block and paint in it" |
| Undo a whole group of edits and keep the work of others | `packages/core/tests/features/edits/transactions.test.ts` | "a whole group is undone, and other work stays" |
| Edit a paused game and see it at once | `packages/core/tests/features/engine/paused.test.ts` | "an edit of a paused game is drawn once, and the simulation is not touched" |
| Go on after a pause with the last of its edits | `packages/core/tests/features/engine/paused.test.ts` | "the first tick after a pause gets the last of its edits, as one swap" |
| Stop a game and start again from the content as it is now | `packages/core/tests/features/engine/paused.test.ts` | "Stop goes to tick 0 of the last run, with the content as it is now" |
| Edit a 3D scene in a pause and see it drawn | `packages/3d/tests/module.test.ts` | "an edit of a paused scene is drawn at once, and a thing that the run moved stays where it is" |
| Change a file before the first tick and start from it | `packages/shell/tests/features/play/session.test.ts` | "a change before the first tick starts the same game again from the new file" |
| Replay a play that was edited while it ran | `packages/core/tests/features/plays/edits.test.ts` | "a play keeps the edits made while it was played, and a replay makes them at the same ticks" |
| Rename an id for each registered kind with an editable id | `tests/content-edits.test.ts` | "rename the id of a %s file and leave the project clean" |
| Check a project in a browser | `packages/core/tests/features/references/project.spec.ts` | "checkProject checks content in a page without Node" |
| Check references in the command and game | `packages/tools/tests/features/commands/references.test.ts` | "check and loadGame name the same missing screen and fix once" |
| Rename ids without editing code | `packages/tools/tests/features/commands/references.test.ts` | "rename: command line checks every listed starter kind and protects source code" |
| Inspect the reference graph and undo a rename with MCP | `packages/tools/tests/features/commands/references.test.ts` | "rename: MCP returns undo and check_game returns the same graph as the command line" |
| Repair moved, renamed or copied files and changed or missing uids | `packages/tools/tests/features/commands/references.test.ts` | "check --write repairs one undoable change and then writes nothing for " |
| Keep the original asset settings when a copy sorts first | `packages/core/tests/features/references/project.test.ts` | "a copied settings file sorts before its asset but the original keeps its uid" |
| Stop publication when files share a uid | `packages/tools/tests/features/commands/link.test.ts` | "a copied uid stops link before sign-in or publication" |
| Change content files with `automata edit` | `packages/tools/tests/features/commands/edit.test.ts` | "edit: command line changes only the files that the ops name" |
| Hold an agent's edits until a person accepts them | `packages/tools/tests/features/commands/edit.test.ts` | "edit: MCP holds edits, and changes the files when they are accepted" |
| Edit in code, by hand or by command, with one result | `packages/tools/tests/features/commands/edit.test.ts` | "the same edit in code, in the file and by the command gives the same bytes and the same hash" |
| Read and write a file of any kind twice with the same bytes | `tests/canonical-files.test.ts` | "a %s file that is read and written twice keeps its bytes and its hash" |
| Never change a default that saved files leave out | `tests/canonical-files.test.ts` | "a default never changes by accident, because every file that leaves it out would change with it" |
| Keep a broken file as it is while the rest of a game is upgraded | `packages/tools/tests/features/check/write.test.ts` | "check --write leaves a file with a mistake as it is, and the check names it" |
| Give each file one lasting name, in the file and in the manifest | `packages/core/tests/features/content/upgrade-files.test.ts` | "an upgrade writes the newest formats, and one uid in each file and in its row" |
| Load an older file whose lists had no ids | `tests/content-upgrades.test.ts` | "a format 1 ${name} file gives an id to each record of its lists" |
| Replace settings of a game while a tag holds, a later tag over an earlier one | `packages/core/tests/features/manifest/manifest.test.ts` | "each tag replaces whole settings in the order given, and a later one wins" |
| End one play of each starter in the same state under every tag | `tests/tags.test.ts` | "one play of %s ends in the same state under every tag" |
| Find a tag that nothing applies, with the closest names | `packages/tools/tests/features/check/tags.test.ts` | "check names a tag that nothing applies, with the closest names" |
| Start in play on the development server with the tag `debug` | `packages/shell/tests/journeys/live-content.spec.ts` | "the tag debug holds on the development server" |
| Start in play on a touch device with the tag `touch` | `packages/shell/tests/journeys/languages.spec.ts` | "the tag touch holds only on a touch device, and debug in no build" |
| Turn the page to right-to-left with the language, and back | `packages/shell/tests/journeys/languages.spec.ts` | "a language written from right to left turns the page, and another turns it back" |
| Edit ordinary and variant texts with the words control | `tests/character-kinds.test.ts` | "a words control edits plain texts and the words of each variant" |
| Find missing texts and placeholders in any language | `packages/tools/tests/features/check/notes.test.ts` | "check compares missing texts and placeholders in both directions, including variants" |
| Check plural forms against the language and the translator's note | `packages/tools/tests/features/check/notes.test.ts` | "check accepts French many and reports a missing or unknown plural category by language" |
| Write notes for translators beside the words of a game | `packages/tools/tests/features/check/notes.test.ts` | "notes beside a language file, and alone in a folder, are no language and no area" |
| Find a note for a text that no language has | `packages/tools/tests/features/check/notes.test.ts` | "check names a note for a text that no language has" |
| Know which plural forms a language needs, the same on every runtime | `packages/core/tests/features/words/words.test.ts` | "a language asks for the same plural categories on every runtime" |
| Name a game's own kinds in a map, and settings by tag, language and target | `packages/core/tests/features/manifest/manifest.test.ts` | "F-2 format 2 names own kinds in a map, and takes targets, overrides, directions and uids" |
| Read a label and a unit for every value of every kind | `tests/content-annotations.test.ts` | "every value has a label, and every number says its unit or why it has none" |
| A camera file turns in degrees in format 2, and one in radians keeps its speed | `packages/3d/tests/features/camera-settings/settings.test.ts` | "format 1 turns in radians, format 2 in degrees, and both give the same bits" |
| A game's own kind says how a tool shows its fields, with buttons | `packages/core/tests/features/content/formats.test.ts` | "a game's own kind may hold notes and defaults, and a broken button is named with its line" |
| A long screen folds into drop-downs: one open at a time, Back always leaves, the last one opens again | `packages/shell/tests/journeys/drop-downs.spec.ts` | "18: by touch or click, a heading opens its rows and closes any other; Back leaves; the last one opens again" |
| Keys and a pad walk the headings and the open drop-down's rows; a heading is read as open or closed | `packages/shell/tests/journeys/drop-downs.spec.ts` | "18: by ${way} alone, up and down walk the headings and the open one's rows, a heading is read as open or closed, and Back leaves" |
| Controls folds the key rows into "Your keys" ("Your buttons" after a pad) | `packages/shell/tests/journeys/drop-downs.spec.ts` | "20: Controls folds the key rows into "Your keys" ("Your buttons" after a pad); Tap instead of hold is a row of its own" |
| A drop-down's card is as tall as its rows, in four languages and the 212 px box | `packages/shell/tests/journeys/drop-downs.spec.ts` | "19: on ${size}, a card is as tall as its rows, each heading on one line or, where it cannot fit, broken at a space, in every language measured" |
| `automata check` names a drop-down inside a drop-down, an empty one, and a heading word nobody wrote | `packages/tools/tests/features/check/check.test.ts` | "check: a drop-down inside a drop-down fails, naming the screen file and its line" |
| A game writes the shape of its own kind of file as a plain JSON Schema file, and each game checks with its own | `packages/core/tests/features/content/kinds.test.ts` | "two games on one page each check with their own level kind" |
| Every mistake in a content file is said in plain words, with its line and a fix | `packages/core/tests/features/content/say.test.ts` | "no sentence names a word of the checker, and each starts with a capital or a quote and ends with a full stop" |
| `automata check` names a typo in a level with its file and line, and a kind of file with no shape | `packages/tools/tests/features/check/kinds.test.ts` | "a typo in a level is named with its file and line" |
| A changed file is taken by the running game; a bad one changes nothing | `packages/core/tests/features/content/live.test.ts` | "a bad change keeps the old value and gives the problem with its line" |
| Hear which files changed while the game runs | `packages/core/tests/features/content/live.test.ts` | "observers of contentReloaded hear the changed ids once, after what was worked out from the old files is gone" |
| Save two files at once, and the game hears of both together | `packages/shell/tests/features/play/session.test.ts` | "observers of contentReloaded hear every file changed since the last step, once" |
| Read the place of a thing from a 2D scene file | `packages/2d/tests/scene.test.ts` | "placeOf2D says where a thing stands in the file, and names the closest ones when there is none" |
| Find and move a thing of a 2D scene by its name | `packages/2d/tests/scene.test.ts` | "a thing of the 2D scene is found and moved by its name, and the move is saved" |
| An episode's files are read only when it is played, once | `packages/core/tests/features/content/live.test.ts` | "with later, an episode file is read only when its episode is asked for, once" |

## Episodes and editions (`core`, `shell`)

| Journey | Test file | Test |
| --- | --- | --- |
| A win leads to the next-episode screen; episode two starts with what episode one carried, by touch, keys and a pad, and keeps it through a reload, Continue and Try again; episode three says coming soon | `packages/shell/tests/journeys/episodes.spec.ts` | "episode two starts with the stars of episode one, and keeps them through a reload" |
| In an edition that does not open episode two, the next-episode screen says so and it cannot be played | `packages/shell/tests/journeys/episodes.spec.ts` | "episodes: in the Standard Edition, episode two is not in your edition and cannot be played" |
| A build naming an edition the game does not have says so, and no game starts | `packages/shell/tests/journeys/episodes.spec.ts` | "episodes: a build that names an edition the game does not have says so, and no game starts" |
| A save from a newer version of the game is not played or written over, and says why | `packages/shell/tests/journeys/episodes.spec.ts` | "episodes: a save from a newer version of the game is not played or written over, and says why" |
| Which episodes each edition opens: out, coming soon and locked | `packages/core/tests/features/episodes/episodes.test.ts` | "every status against an edition that opens it and one that does not" |
| A mistake in an episodes file is named with its file and line | `packages/core/tests/features/episodes/episodes.test.ts` | "a mistake in an episodes file is named with its file and line when the game loads" |
| A newer game reads an older save after its steps | `packages/core/tests/features/saves/version.test.ts` | "a newer game reads an older save after its steps, and a version with no step changes nothing" |
| A save from before the stars were things (test game version 1) is brought in and plays on: its stars move into the world and are drawn | `packages/shell/tests/journeys/old-save.spec.ts` | "L2-4: a save from before the stars were things is brought in and plays on, its stars in the world and drawn" |
| A play of a later episode replays to the same end | `packages/core/tests/features/plays/plays.test.ts` | "property: a play of a later episode, with what it carried, replays to the same end" |

## The look (`shell`)

| Journey | Test file | Test |
| --- | --- | --- |
| The default look at each screen size | `packages/shell/tests/journeys/look.spec.ts` | "the default look at ${size.name}: card, type, parts, corners and focus" |
| A theme file restyles the shell from tokens alone | `packages/shell/tests/journeys/look.spec.ts` | "a theme file restyles the shell from tokens alone: ${name}" |
| Bigger text grows the type by its step | `packages/shell/tests/journeys/look.spec.ts` | "Bigger text ${textSize}: the base size grows by its step, and the rows and font stay as they are" |
| More contrast changes the colours, and every words pair is 4.5 to 1 | `packages/shell/tests/journeys/look.spec.ts` | "More contrast ${contrast}: the colours change as the look says, and every words pair is 4.5 to 1" |
| Less motion shortens or removes the moves | `packages/shell/tests/journeys/motion.spec.ts` | "Less motion 1: the card only fades in, in 0.4 of the time" |
| Every screen move is on anime.js, none in CSS | `packages/shell/tests/journeys/motion.spec.ts` | "Less motion 0: the card moves in through anime.js, with transform and opacity, and no CSS moves anything" |
| The splash logo grows in, only fades at Less motion 1, and stays still at 2 | `packages/shell/tests/journeys/moves.spec.ts` | "Less motion 0: the splash logo grows in and fades in, then is left as the CSS has it" |
| A device that asks for less motion or more contrast starts with it | `packages/shell/tests/journeys/look.spec.ts` | "a fresh profile that asks for less motion starts at level 2, and one that asks for more contrast at level 1" |
| The game canvas is sharp on a sharp screen | `packages/shell/tests/journeys/look.spec.ts` | "the game canvas is drawn at the size it is shown, so it is not blurry on a sharp screen" |
| Colours offers four palettes with their player colours; a choice shows at once and is kept | `packages/shell/tests/journeys/palettes.spec.ts` | "21: Colours shows four one-of-four choices with their player colours; a choice shows at once and is kept" |
| Each player's HUD mark and bar take the palette's player colour | `packages/shell/tests/journeys/palettes.spec.ts` | "19: under palette ${palette} each player's mark and bar on the HUD are that player's colour, and the menu follows" |
| The game draws each player in that player's palette colour, kept after a reload | `packages/shell/tests/journeys/palettes.spec.ts` | "19: under palette ${palette} each player's mark and bar on the HUD are that player's colour, and the menu follows" |
| Dyslexia-friendly letters change every word, load only when on, and are kept | `packages/shell/tests/journeys/letters.spec.ts` | "22: the switch puts the words in OpenDyslexic, asked for only once it is on, and it is kept" |
| Help seeing turns the letters on | `packages/shell/tests/journeys/letters.spec.ts` | "22: Help seeing turns the letters on, and its line says so" |
| No button is cut off and nothing overlaps at any text size, in English and Spanish | `packages/shell/tests/journeys/letters.spec.ts` | "22: at each text size, in English and Spanish, no button is cut off and no parts overlap" |
| A game without the font has no letters switch | `packages/shell/tests/journeys/letters.spec.ts` | "22: a game without the font has no letters switch, and Help seeing says what it always said" |
| "Your saves" shows the Autosave first, each save a card with its picture, details, play time and time, and a bin | `packages/shell/tests/journeys/save-cards.spec.ts` | "5, 6: "Your saves" lists the Autosave first, each card with its picture, details, play time and time" |
| A save from a newer version or from before pictures shows the dashed box; an old save shows a play time | `packages/shell/tests/journeys/save-cards.spec.ts` | "5: a save from a newer version shows the dashed box and says so; an old save shows the box and its tick as play time" |
| "Save your game" lists Save 1 to 3, the first empty one the main one, a newer version's never pressed | `packages/shell/tests/journeys/save-cards.spec.ts` | "13: "Save your game" lists Save 1 to 3 in slot order, never the Autosave, with the main look on the first empty one" |
| The save cards fit at every size, text size and language, letters on or off, and Back is reached | `packages/shell/tests/journeys/save-cards.spec.ts` | "7: at each size, text size and language, with the letters on and off, nothing is cut off or overlaps" |
| The saving sign shows for 350 ms after a Save by hand, says "Saving" to a screen reader, and covers no button | `packages/shell/tests/journeys/save-cards.spec.ts` | "8: a Save by hand shows the sign at once, for 350 ms, a ring with no words that covers no button" |
| The saving sign turns, and holds still with Less motion | `packages/shell/tests/journeys/save-cards.spec.ts` | "8: the ring turns at full motion and holds still with Less motion" |
| A damaged save says "This save is damaged.", apart from a newer one, and says when an earlier save is kept | `packages/shell/tests/journeys/save-cards.spec.ts` | "6: a damaged save says so, apart from a newer one" |
| In the 212 and 274 px boxes the ordinary Spanish save and its bin fit above the fade, and damaged cards and their question stay readable | `packages/shell/tests/journeys/save-cards.spec.ts` | "7: the damaged cards and their question are whole at each size, text size and language, in the 212 px box" |
| By touch, keys or pad, a damaged Autosave offers the save before it, and yes plays it as it was saved | `packages/shell/tests/journeys/earlier-save.spec.ts` | "a damaged Autosave offers the save before it from "Your saves", and yes plays it" |
| "Not now" on the damaged question changes nothing and gives the focus back | `packages/shell/tests/journeys/earlier-save.spec.ts` | ""Not now" changes nothing and gives the focus back to the card" |
| Continue asks the same question; the menu's ready pick never hands a damaged save over | `packages/shell/tests/journeys/earlier-save.spec.ts` | "6: Continue asks the same question; the menu’s ready pick never hands a damaged save over" |
| Play not saved asks "Load Autosave?" first, then the damaged question | `packages/shell/tests/journeys/earlier-save.spec.ts` | "6: play not saved asks "Load Autosave?" first, then the damaged question" |
| A damaged save with nothing earlier says so, cannot be played and asks nothing | `packages/shell/tests/journeys/earlier-save.spec.ts` | "5, 6: a damaged save with nothing earlier says so, cannot be played, asks nothing, and Continue is gone" |
| Deleting a damaged save asks first, then it and its earlier save are gone | `packages/shell/tests/journeys/earlier-save.spec.ts` | "6: deleting a damaged save asks first, then both it and its earlier save are gone" |
| Saving over a damaged slot asks first, and its earlier save stays | `packages/shell/tests/journeys/earlier-save.spec.ts` | "6: saving over a damaged slot asks first; the slot then holds the new save, and its earlier save stays" |
| A page reloaded on the damaged question has changed nothing | `packages/shell/tests/journeys/earlier-save.spec.ts` | "edge case: a page reloaded while the question shows has changed nothing" |
| A pad's B is "Not now" on the damaged question | `packages/shell/tests/journeys/earlier-save.spec.ts` | "edge case: a pad’s B is "Not now" too" |
| The earlier save is put back before its episode is read; a slow read shows the loading screen, then play | `packages/shell/tests/journeys/earlier-save.spec.ts` | "edge case: a slow network: the question comes before the episode is read, then the loading screen, then play" |
| A failed read names the file, and the earlier save stays in its slot | `packages/shell/tests/journeys/earlier-save.spec.ts` | "edge case: a failed network: the file is named, and the earlier save stays in its slot" |
| A device that refuses storage says it cannot keep saves, and nothing changes | `packages/shell/tests/journeys/earlier-save.spec.ts` | "edge case: a device that refuses storage says it cannot keep saves, and nothing changes" |
| With every save reading, nothing asks and no earlier save is read or put back | `packages/shell/tests/journeys/earlier-save.spec.ts` | "8: with every save reading, nothing asks and no earlier save is read or put back" |
| From pause, by touch, keys or pad: save into a slot, save over it after a question, load it, and delete it after a question | `packages/shell/tests/journeys/saves.spec.ts` | "13, 13a: by ${way}, save into a slot from pause, save over it, load it, and delete it" |
| Pausing saves nothing; play that is not saved asks before Load and Main menu | `packages/shell/tests/journeys/saves.spec.ts` | "13b: pausing writes nothing; play that is not saved asks before Load and Main menu, and a save stops the asking" |
| Arrows pressed the moment a question opens stay where they put the focus | `packages/shell/tests/journeys/saves.spec.ts` | "13b: arrows pressed the moment a question opens are kept" |
| A checkpoint fills the Autosave with a picture, play time and the game's details, with the sign over play | `packages/shell/tests/journeys/saves.spec.ts` | "1, 2, 8, 13b: a star is a checkpoint: the Autosave keeps the picture, play time and stars, and the sign shows over play" |
| The game never writes Save 1 to 3 by itself | `packages/shell/tests/journeys/saves.spec.ts` | "10, D6: five checkpoints and five pauses leave Save 1 to 3 as the player made them, byte for byte" |
| A device that cannot keep saves says so, and play goes on | `packages/shell/tests/journeys/saves.spec.ts` | "9: a device that cannot keep saves says so on pause and on a Save, shows no sign, and play goes on" |
| A brought-in save whose picture is a web address shows the dashed box and fetches nothing | `packages/shell/tests/journeys/saves.spec.ts` | "3: a save brought in with a picture that is an address shows the dashed box and asks that address for nothing" |
| Offline, saves and their pictures still work | `packages/shell/tests/journeys/saves.spec.ts` | "edge case: offline, a checkpoint, then pause and load the Autosave: no request, and the pictures show" |
| Leaving the page in play saves; a reload at once always reads the save | `packages/shell/tests/journeys/saves.spec.ts` | "edge case: hidden on the checkpoint frame or anywhere in play, then reloaded at once, 40 times: the save always reads" |
| A checkpoint save is quick, and four full saves stay small | `packages/shell/tests/journeys/saves.spec.ts` | "11: a checkpoint holds the game up under two frames, and four full slots fit under 150,000 characters" |
| The starter's keys alone reach Save and Load on pause, and Back returns to pause | `packages/shell/tests/journeys/saves.spec.ts` | "13: the starter-style keys alone reach Save and Load on pause, and Back from either is the pause screen again" |

## Running and drawing a game (`core`, `2d`)

| Journey | Test file | Test |
| --- | --- | --- |
| Find the cheapest grid route around walls | `packages/extensions/tests/features/paths/grid.test.ts` | "200 seeded pairs on a 20 by 11 grid match exhaustive costs with and without diagonals" |
| Repeat a route when several cost the same | `packages/extensions/tests/features/paths/grid.test.ts` | "equal routes on an open grid give the same places every time" |
| Keep diagonal steps clear of corners | `packages/extensions/tests/features/paths/grid.test.ts` | "a diagonal cannot squeeze between touching walls or skim a single closed cell" |
| Ignore a position beyond the grid | `packages/extensions/tests/features/paths/grid.test.ts` | "positions outside any of the four grid edges return -1" |
| Handle missing graph places | `packages/extensions/tests/features/paths/search.test.ts` | "a route with a start or goal outside the graph returns null" |
| Follow weighted graph edges in the allowed direction | `packages/extensions/tests/features/paths/search.test.ts` | "graph routes use edge costs, file order, one-way edges and current closures" |
| Bound the work of a route search | `packages/extensions/tests/features/paths/search.test.ts` | "a search opens exactly the limit of places, 4096 by default" |
| Choose a route on either map | `packages/extensions/tests/features/paths/walk.test.ts` | "P6: the grid and graph both switch from the long way to the shortcut" |
| Open a gate from a rule | `packages/extensions/tests/features/paths/walk.test.ts` | "P7: code and paths.block share one version and repeated values leave it alone" |
| Finish the current step before turning | `packages/extensions/tests/features/paths/walk.test.ts` | "P8: opening mid-step changes the route exactly at the next place" |
| Wait for a way to reopen | `packages/extensions/tests/features/paths/walk.test.ts` | "P9: closing the next step turns the walker back and a blocked walker waits without searching" |
| Limit searches as gates change | `packages/extensions/tests/features/paths/walk.test.ts` | "P10: 600 ticks and two gate changes cost exactly three searches" |
| Save and replay three walkers | `packages/extensions/tests/features/paths/walk.test.ts` | "P11: three walkers replay every route and resume a mid-step save across four gate changes" |
| Send a townsperson to the market | `packages/extensions/tests/features/brains/walk.test.ts` | "P12: walk-to fails while the gate is closed and finishes at the market when it opens" |
| Locate mistakes in a paths file | `packages/tools/tests/features/check/paths.test.ts` | "P11: check locates a ragged row, a place on a wall and a missing graph endpoint" |
| Check rule and brain destinations | `packages/tools/tests/features/check/paths.test.ts` | "check validates paths.block and nested walk-to against listed maps" |
| Keep route calculations deterministic across engines | `packages/extensions/tests/features/paths/search.test.ts` | "paths source uses no roots, trigonometry or powers" |
| Register the 2D stage and draw the game between frame boundaries | `packages/2d/tests/module.test.ts` | "module2D brackets game and module drawings and registers the picture traits and optional style" |
| Play and replay the starter without a graphics device | `packages/tools/tests/features/commands/headless-2d.test.ts` | "plain Node imports, plays and replays the 2D starter without loading three or GPU code" |
| Offer the quality levels the stage supports | `packages/shell/tests/features/stage-open/open.test.ts` | "the menu and the renderer offer Ultra only when the device lists it" |
| Holding right moves the shape right and nothing else | `packages/2d/tests/move-a-shape.test.ts` | "holding right moves the shape right and nothing else" |
| Touch beats pad beats keys in the same tick | `packages/core/tests/features/input/input.spec.ts` | "touch beats pad beats keys when two are used in the same tick" |
| A pad that drops out is named, and comes back | `packages/core/tests/features/input/input.spec.ts` | "a pad that drops out is named, and comes back when it does" |
| A mouse click held holds its action; Control and a click is a right click | `packages/core/tests/features/input/mouse.test.ts` | "on a Mac, Control and a click is a right click; a finger or a pen on the picture is not the mouse" |
| A two-finger scroll pushes a stick; a pinch is not a scroll | `packages/core/tests/features/input/mouse.test.ts` | "a scroll counts as a press of its way for one tick; a pinch is a scroll with Control, and is not a scroll" |
| Replaying a recorded play gives the same hash | `packages/core/tests/features/plays/plays.test.ts` | "property: replaying a recorded play gives the same hash, ten times" |
| A save reads back the same, and a broken file is a plain problem | `packages/core/tests/features/saves/saves.test.ts` | "a broken file gives a plain problem and every other slot still reads (criterion 7)" |
| The sound buses and Mute set the volume | `packages/core/tests/features/audio/audio.spec.ts` | "mute(true) puts the master at 0 and mute(false) brings back the volume it had" |
| Sprites draw from a pool that frame 2 does not grow | `packages/2d/tests/features/sprites/sprites.spec.ts` | "2,000 calls make 2,000 pooled sprites, and frame 2 makes no more" |
| A missing picture is drawn as a magenta square | `packages/2d/tests/features/sprites/sprites.spec.ts` | "a picture that is not there is drawn as a magenta square, and nothing throws" |
| Words are drawn where and in the colour asked for | `packages/2d/tests/features/text/text.spec.ts` | "draws the words in the colour asked for, at the place asked for" |
| The frame counter counts each kind of draw call | `packages/2d/tests/features/frame-count/frame-count.spec.ts` | "calls counts each kind of draw call of the last finished frame" |
| With no shell, a pad moves the shape, and touch beats the pad | `packages/2d/tests/features/run/run.spec.ts` | "with no shell, a pad moves the shape, and touch beats the pad in the same tick" |
| Two games on one page each move and draw only their own shape | `packages/2d/tests/features/run/run.spec.ts` | "two games on one page: each moves and draws only its own shape" |
| A game draws with WebGPU where the browser has it, else WebGL | `packages/2d/tests/features/run/webgpu.spec.ts` | "with WebGPU on, the game draws with WebGPU, and keeps drawing its shape" |
| Things with a shape, picture or words are drawn by the draw system, as by hand | `packages/2d/tests/features/draw/draw.spec.ts` | "things drawn by the draw system match the hand-drawn twin, pixel for pixel" |
| A game keeps its things in an ECS world, and replays and saves keep them | `packages/core/tests/features/world/world.test.ts` | "property: a game with 200 entities, added and removed as it plays, replays to the same hash ten times" |
| Restoring a game preserves creation order and the hash at every later tick | `packages/core/tests/features/world/order.test.ts` | "500 seeded games match straight play at every tick after a mid-game restore" |
| A held picture the browser cancels, or a page left behind, stops a game with no shell | `packages/2d/tests/features/run/run.spec.ts` | "a held picture the browser cancels, or a page left behind, stops the walk (4-h1)" |
| A finger just past a button presses it; where two rings meet the nearer wins; never a mouse | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "13: a finger 12 px past Jump jumps; where two rings meet the nearer button wins; a mouse never near-misses" |
| A floating stick comes to the thumb and goes home when let go | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "14: a floating stick comes to the thumb, walks the square, and goes home when let go" |
| Three-digit HUD chips stay at least 8 px apart when switching to touch at 640 × 360, 640 × 212 and 640 × 183 in English and Spanish, including high contrast and a safe-area inset | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "three-digit HUD chips stay apart in short touch frames" |
| The saving sign sits beside Pause in short frames, clear of the full touch arc | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "the saving sign clears Pause and every touch ring by 8 px in a short frame" |
| Touch rings and labels stay legible on white, tan and dark ground. A smaller font keeps more names whole | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "touch rings and their labels stay readable on white and Paint fits the smaller ring" |
| The on-screen controls start 8 px apart or more, 8 px inside the edges and clear of the pause button, in a 212 px game box under the top bar too | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15: the on-screen controls start apart, 8 px or more between any two, from the edges and the pause button (4-o)" |
| At Bigger text 2 the pop-up fits below the HUD between the stick and six buttons in a 212 px game box | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15, six buttons at Bigger text 2 in the 212 px box: the arc leaves the pop-up room, so it shows whole in play" |
| In the 212 px box with six buttons at Normal text, with the dyslexia letters, a pop-up shown in play meets no HUD chip, control or Pause; else it waits for the next screen | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15, six buttons at Normal text in the 212 px box, en with the dyslexia letters: a pop-up in play meets no HUD chip, control or Pause" |
| The same in Spanish with the usual letters | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15, six buttons at Normal text in the 212 px box, es: a pop-up in play meets no HUD chip, control or Pause" |
| No near miss while the layout editor is open, or on the pause button | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "13, never: no near miss while the layout editor is open, or for a finger on the pause button in a ring" |
| A second finger lifted does not stop a walk | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "16: holding the picture, a second finger pressing and lifting Jump does not stop the walk (4-h2)" |
| A game runs at any speed from 1% to 10 times, and plays the very same | `packages/core/tests/features/input/loop.test.ts` | "one fixture of inputs played through the loop at 0.5, 1 and 2 reads the same hash at tick 600" |
| A game can ask for a slow moment, and its hash is the same with or without it | `packages/core/tests/features/game/slow-motion.test.ts` | "the hash of a play is the same with and without the calls" |
| Any moment of a round just played is found again exactly | `packages/core/tests/features/plays/round.test.ts` | "a seek to every 37th tick gives that tick hash" |
| A long round keeps only its last 10 minutes | `packages/core/tests/features/plays/round.test.ts` | "a round of 40,000 ticks holds 36,000 or fewer, and every seek inside it agrees" |
| On a sideways phone with a notch the HUD, the pause button, the controls, a pop-up and the replay's buttons are whole inside the safe box | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 1: on a sideways phone with a notch, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box" |
| On a 640 by 360 phone with a notch at each side the same parts, the replay's bar too, are whole inside the safe box | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 1: on a 640 by 360 phone with a notch at each side, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box" |
| On an upright phone with a notch the same parts are whole inside the safe box | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 1: on an upright phone with a notch, every HUD chip, the pause button, each touch control, a pop-up and the replay's buttons are whole inside the safe box" |
| Held sideways, a game fills its box with no black bar, and draws from the top left of the part always seen | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 2: sideways, the test game fills its box to the pixel, the part always seen is whole, the corners are its sky or ground, and 0, 0 is the part's top left" |
| Held upright, a game fills its box with no black bar, and draws from the top left of the part always seen | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 2: upright, the test game fills its box to the pixel, the part always seen is whole, the corners are its sky or ground, and 0, 0 is the part's top left" |
| A round's replay ends on the round's own hash whatever the screen's size | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c criterion 5: the recorded round plays back to its own hash on a 640 by 360, a 780 by 360 and a 360 by 640 box" |
| A phone turned while the game loads shows the loading bar in the safe box, and the game fills the turned screen | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c edge: a phone turned while the files still load shows the loading screen in the safe box, and the first frame already fills the turned box" |
| Turning the phone or pulling the window writes no setting | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c edge: no setting is written by a turn or a pull of the window" |
| A stick held while the phone turns lets go, and the player stops | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c edge: a stick held while the phone turns is let go once, and the square does not keep walking" |
| A game that does not grow keeps its shape, with a soft copy of its picture around it | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 2: a game that says "grows": "none" keeps its shape to the pixel, and its corners are a soft copy, neither black nor its sharp picture" |
| A game that grows only wider, held upright, has the soft copy above and below | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 2: a game that grows wider, held upright, has edge fill above and below and none at the sides" |
| Pixel art grows by whole steps and still fills the box | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 2: with a pixel-art theme the scale is a whole number and the canvas still covers the box" |
| The stick and the buttons keep the same distance from the screen's corners on every phone | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 3: the stick and six buttons sit the same px from their corners of the safe box on three screens" |
| Upright, the buttons stay off the part of the game always seen; sideways that part sits in the middle | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 4: upright, no touch control meets the part always seen; sideways the part is in the middle of the safe box" |
| Fit short and long action words inside touch buttons | `packages/shell/tests/journeys/fill-the-screen.spec.ts` | "10c case 5: short and long action words fit their rings in English and Spanish with either font" |
| In the button editor a move button moves a button a small step, and turning the phone keeps the changes | `packages/shell/tests/journeys/touch-editor.spec.ts` | "16: a move button moves a control 8 px; a turn with the editor open keeps the draft and every control whole (step 10c)" |
| Six buttons start apart, and a message never lies over one, in a small box too | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15, six buttons: the controls start apart and a pop-up showing meets none of them, in the 212 px box too" |
| With big text in a small box, the arc of buttons leaves a message room to show whole in play | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "15, six buttons at Bigger text 2 in the 212 px box: the arc leaves the pop-up room, so it shows whole in play" |
| With Help with buttons, six bigger buttons never meet, and turning it off puts them back | `packages/shell/tests/journeys/presets.spec.ts` | "six buttons with Help with buttons: none meet or shrink upright or in the 212 px box; sideways the main is 120 px, the others 100; off puts them back" |
| With the buttons drawn smaller, a dragged button lands under the finger | `packages/shell/tests/journeys/presets.spec.ts` | "six buttons with Help with buttons in the 212 px box, shown smaller: a dragged Run is drawn under the finger; Right moves it 8 px" |

## Making art (`art`)

| Journey | Test file | Test |
| --- | --- | --- |
| A brief makes a PNG with its sidecar, and the call is in the ledger | `packages/art/tests/features/make/make.test.ts` | "a brief makes a PNG with a complete sidecar, and its call is in the ledger" |
| At $50 in a month no art call is made | `packages/art/tests/features/make/make.test.ts` | "at $50 this month, no call is made; last month does not count" |
| A bad brief is refused in plain words before any call | `packages/art/tests/features/make/make.test.ts` | "a brief without a good name or prompt is refused in plain words, before any call" |
| The palette step leaves only palette colours | `packages/art/tests/features/palette/palette.test.ts` | "property: over 200 seeded pictures, the palette step leaves only Resurrect 64 colours, fully solid or fully clear" |
| Check and clean a PNG with a [palette file](../examples/palette.json) | `tests/pixel-art.test.ts` | "a palette file beside a mark controls check, asset prepare and offline cleanup" |
| Generate art with `resurrect64`, a custom list or a local palette file | `packages/art/tests/features/make/make.test.ts` | "makeArt applies the brief's palette" |
| Keep palette files inside the chosen directory | `packages/art/tests/features/palette/palette.test.ts` | "loadPalette reads local JSON lists and objects and rejects escapes and symbolic links" |
| A blown-up picture shrinks back to its real pixels | `packages/art/tests/features/clean/clean.test.ts` | "The cleaner shrinks a noisy 8x picture back to its real pixels" |
| Clean noisy local pixel art once and preserve its size after edits | `tests/pixel-art.test.ts` | "clean shrinks a noisy local sprite once before both checks" |
| Repair a generated sprite or shrink a replacement PNG | `packages/art/tests/features/make/make.test.ts` | "clean repairs a generated sprite at native size and shrinks a noisy replacement" |
| Shrink noisy replacements with 8, 16 or 256 colours | `packages/art/tests/features/make/make.test.ts` | "clean shrinks a noisy replacement with a free palette" |

## The page around the game (`shell`)

| Journey | Test file | Test |
| --- | --- | --- |
| A slow game shows a loading bar that only rises, then the menu | `packages/shell/tests/journeys/page.spec.ts` | "criterion 1: slow files show a loading bar that only rises, then the menu" |
| A file that cannot be read ends on the plain problem page | `packages/shell/tests/journeys/page.spec.ts` | "criterion 1: a file that cannot be read ends on the plain problem page, not a stuck bar" |
| A first visit picks the language, Spanish shows everywhere, and it is not asked again | `packages/shell/tests/journeys/page.spec.ts` | "criterion 2 and 3: a first visit asks the language; Spanish then shows on every screen, and a reload never asks again" |
| A new version on the server is offered, and Get it now reloads | `packages/shell/tests/journeys/page.spec.ts` | "criterion 4: a changed game on the server offers the new version when the page comes back, and Get it now reloads" |
| A pad alone reaches a pop-up and presses Get it now | `packages/shell/tests/journeys/page.spec.ts` | "criterion 12: a pad alone reaches a pop-up and presses Get it now" |
| The page never scrolls, selects, zooms or opens menus over the game | `packages/shell/tests/journeys/page.spec.ts` | "criterion 5: the page does not scroll, select, zoom or open menus over the game" |
| Full screen on Settings goes fullscreen and back | `packages/shell/tests/journeys/page.spec.ts` | "criterion 5: Full screen on Settings goes fullscreen and back" |
| Full screen is hidden where the browser cannot do it | `packages/shell/tests/journeys/page.spec.ts` | "criterion 5: Full screen is not offered where the browser cannot do it" |
| An error anywhere on the page shows the error screen, and Try again plays | `packages/shell/tests/journeys/page.spec.ts` | "criterion 6: an error outside the game loop shows the error screen, and Try again plays" |
| Music and effects play, music is quieter off play, Mute silences all | `packages/shell/tests/journeys/page.spec.ts` | "criterion 8: music plays, quieter off play; a point plays an effect; Mute silences it all" |
| Three new games play one copy of the looping music | `packages/shell/tests/journeys/page.spec.ts` | "criterion 8: three new games in one visit play one copy of the looping music" |
| Graphics shows on Settings only where its levels look different | `packages/shell/tests/journeys/page.spec.ts` | "criterion 9: Graphics shows on Settings only where its levels draw differently" |
| Each graphics level draws the canvas at its pixel ratio | `packages/shell/tests/journeys/page.spec.ts` | "criterion 9: each graphics level draws the canvas at its pixel ratio" |
| Auto graphics steps down once on a slow device | `packages/shell/tests/journeys/page.spec.ts` | "criterion 9: Auto starts at Medium on a phone and steps down once when frames are slow" |
| Buzz, the slow-device page, turn sideways and the flashing warning are on by default | `packages/shell/tests/journeys/page.spec.ts` | "criterion 10: buzz, the slow-device page, turn sideways and the flashing warning are on by default" |
| After a failed start, restore default settings and load the same save | `packages/shell/tests/journeys/safe-start.spec.ts` | "7: after a broken start, default settings bring back the menu and Save 1 still plays" |
| Keep settings with Try again as is, Escape, pad B or Back, or accept defaults with Enter or pad A | `packages/shell/tests/journeys/safe-start.spec.ts` | "8, 9: the focused recovery page takes ${input}" |
| Read both answers in all six languages on phones, tablets, computers and in the framed example | `packages/shell/tests/journeys/safe-start.spec.ts` | "the two answers fit at all three looks in ${language}" |
| Leave while the game loads or waits for an answer and return without a recovery prompt | `packages/shell/tests/journeys/safe-start.spec.ts` | "11: reloading at the loading bar or the flashing warning never asks for recovery" |
| Protect loading on reload without adding a pause screen to browser history | `packages/shell/tests/features/platform/storage.test.ts` | "reload protects startup without pausing gameplay until pagehide" |
| Record a background startup failure only if the page resumes before its first frame | `packages/shell/tests/features/startup/safe-start.test.ts` | "a failure after leaving during ${phase} keeps the previous mark until resume" |
| Recover from an error before the first screen, with no recovery prompt for errors in play | `packages/shell/tests/journeys/safe-start.spec.ts` | "12: the guard marks an error during a question but leaves play alone" |
| With no graphics card, a full page says the game may run slowly before the first screen, and OK closes it for good | `packages/shell/tests/journeys/notice-page.spec.ts` | "1: with no graphics card the page is up before the first screen, closes on OK to the menu, and is not shown after a reload" |
| The start-up pages never show in play: a game that starts in play waits for OK, its time still | `packages/shell/tests/journeys/notice-page.spec.ts` | "2: never in play: a game that starts in play waits for OK on both pages, its time still, and no screen after it holds the words" |
| A page file turns each of those off | `packages/shell/tests/journeys/page.spec.ts` | "criterion 10: a page file turns each of them off" |
| ?debug shows the debug window; without it the library never loads | `packages/shell/tests/journeys/page.spec.ts` | "criterion 11: ?debug shows the debug window, its lines and buttons work; without it the library never loads" |
| ?debug shows the worst frame and the last 20 game state changes, a key that changes every tick as one row; a picked one shows before and after | `packages/shell/tests/journeys/page.spec.ts` | "?debug shows the worst frame, folds a key that changes every tick into one row, and a picked one before and after" |
| ?debug shows a game's own named timer | `packages/shell/tests/journeys/things.spec.ts` | "C6 and C16: ?debug shows the entity count, each group’s time and each set’s time" |
| ?touch shows the touch controls on a computer, and keys do not hide them | `packages/shell/tests/journeys/page.spec.ts` | "?touch shows the touch controls on a computer in play, and a key press does not hide them" |
| The top bar uses the same translated game name as the menu | `packages/shell/tests/journeys/top-bar.spec.ts` | "the top bar uses the Spanish game name" |
| A game shown on a web page has a bar above it (name, Full screen, Mute, See the code) and waits, dimmed, under Click to try | `packages/shell/tests/journeys/top-bar.spec.ts` | "the bar shows the name, Full screen, Mute and the code link; the game waits, dimmed, until Click to try" |
| An embedded game leaves the first Tab on the parent page | `packages/shell/tests/journeys/framed-example.spec.ts` | "Tab starts on the parent page" |
| Swiping up on either bar scrolls the parent | `packages/shell/tests/journeys/framed-example.spec.ts` | "swiping up on ${selector} scrolls the parent" |
| The whole panel blocks selection and long-press menus | `packages/shell/tests/journeys/framed-example.spec.ts` | "the panel blocks selection and long-press menus without blocking panning" |
| A swipe over the cover scrolls the page without starting play. After a tap the game keeps its own swipes. | `packages/shell/tests/journeys/framed-example.spec.ts` | "swiping up on the game scrolls the parent only before Tap to try" |
| A sideways swipe changes the controls slide in a frame | `packages/shell/tests/journeys/framed-example.spec.ts` | "horizontal swipe changes the controls slide" |
| The white cover keeps the mouse instructions readable at every contrast level | `packages/shell/tests/journeys/controls-banner.spec.ts` | "the white cover keeps mouse hints legible at contrast ${contrast}" |
| The touch legend shows matching faces once and wraps whole face and label pairs in English and Spanish with Bigger text | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "the touch legend explains every face without clipping" |
| The touch slide shows the button’s initial until the ring has been measured | `packages/shell/tests/journeys/controls-banner.spec.ts` | "9: each screen shows its own controls" |
| The touch slide reads the initial once when a label starts with that letter and a middle dot | `packages/shell/tests/journeys/touch-forgiving.spec.ts` | "touch rings and their labels stay readable on white" |
| Without touch controls the slide says “Use the buttons on the screen” | `packages/shell/tests/features/controls-banner/hints.test.ts` | "a game with no controls file shows the screen hint on touch" |
| The touch strip lists the translated names of the on-screen controls. They fit the 34 px strip in a 310 px frame in every shell language | `packages/shell/tests/journeys/framed-example.spec.ts` | "touch hints fit in the strip in ${language}" |
| Enter on Click to try starts the game with no mouse | `packages/shell/tests/journeys/top-bar.spec.ts` | "Enter on Click to try starts it, with no mouse" |
| Mute in the bar is the game's own Mute all sound, and both follow each other | `packages/shell/tests/journeys/top-bar.spec.ts` | "Mute in the bar is the game's own Mute all sound: both show it, and the sound goes quiet" |
| Full screen in the bar takes the bar and the game full screen, and back | `packages/shell/tests/journeys/top-bar.spec.ts` | "Full screen in the bar takes the bar and the game full screen, and back" |
| A game that asks for neither has no bar and no cover, and plays at once | `packages/shell/tests/journeys/top-bar.spec.ts` | "a game that asks for neither has no bar and no cover, and plays at once" |
| A bar code link that is not a web address is named with its file | `packages/shell/tests/journeys/top-bar.spec.ts` | "a page file with a bar whose code link is not a web address is named, with its fix" |
| On a phone held upright, turn sideways is asked only after Tap to try | `packages/shell/tests/journeys/top-bar.spec.ts` | "on a phone held upright, nothing is asked under the cover: "Turn your screen sideways" comes after the tap" |
| A click on the bar leaves no focus there, so Space plays the game | `packages/shell/tests/journeys/top-bar.spec.ts` | "a click on Mute or Full screen leaves no focus there, so Space plays the game and changes neither" |
| A pad alone presses Click to try | `packages/shell/tests/journeys/top-bar.spec.ts` | "a pad alone presses Click to try: any button, counted once it is let go" |
| A game shown on a web page can ask for a controls strip under it, which opens on the slide of the device in use | `packages/shell/tests/journeys/controls-banner.spec.ts` | "1, 5: asked for, the strip shows under the game on the slide of the device in use" |
| Choose a paged controls banner in a page file. | `packages/shell/tests/features/formats/page.test.ts` | "RST-100: a page file accepts "controlsBanner": "paged"" |
| Hide unbound hints only for the device missing the binding. | `packages/shell/tests/features/controls-banner/hints.test.ts` | "play omits unbound actions only on the slide without a binding" |
| Use words when a gamepad binding has no picture. | `packages/shell/tests/features/controls-banner/hints.test.ts` | "a pad binding without a picture shows its words" |
| Page hints on the first resize even when the width stays the same | `packages/shell/tests/journeys/controls-banner.spec.ts` | "RST-99: a paged line at its final width fits hints on the first resize" |
| Page through whole keyboard hints on narrow screens | `packages/shell/tests/journeys/controls-banner.spec.ts` | "Paged controls keep keyboard hints whole and reachable on a narrow screen" |
| A game that does not ask has no strip and the whole page | `packages/shell/tests/journeys/controls-banner.spec.ts` | "1: not asked for, there is no strip and the game has the whole page" |
| A game played in a part of a page has its strip in that part | `packages/shell/tests/journeys/controls-banner.spec.ts` | "1: a game played in a part of the page has its strip in that part, under the game" |
| The strip sits under the game, never over it, at a height set by the slide and width | `packages/shell/tests/journeys/controls-banner.spec.ts` | "2, 3: under the game and never over it, at a height set by the slide and width" |
| Inspect inventory across sizes and themes with the HUD hidden | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "Inventory inspection and HUD isolation on" |
| Scroll a 24-slot bag and follow hidden edges | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "Inventory fades follow 24 slots in landscape" |
| Keep a valid selection after spending or dropping a stack | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "Inventory selects the next stack and clears actions on an empty filter" |
| Keep menus inside safe edges and the HUD out of reach across themes | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "empty menu geometry and HUD isolation on" |
| Show the first skill and its action together in landscape | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "the landscape rail leaves the first skill visible beside its action" |
| Fade only the hidden edges of scrolling menus | `packages/shell/tests/journeys/ui-v2-menus.spec.ts` | "menu fades follow hidden edges through scrolling and content resizing" |
| The top bar clears the notch and the compact touch legend clears the home indicator | `packages/shell/tests/journeys/ui-v2-frame.spec.ts` | "host bars and safe game frame on" |
| Keyboard, gamepad and local multiplayer keep full controls | `packages/shell/tests/journeys/ui-v2-frame.spec.ts` | "local seats keep the full touch slide" |
| With no room for it the strip gives way and the game takes the room | `packages/shell/tests/journeys/controls-banner.spec.ts` | "4: with no room for it, there is no strip and the game takes the room" |
| The strip follows the device in use, live, and the Controls screen's key caps agree | `packages/shell/tests/journeys/controls-banner.spec.ts` | "6, 15: the strip follows the device as it is used, and the Controls screen agrees" |
| Using the strip is not using a device and leaves no focus, so Space plays the game | `packages/shell/tests/journeys/controls-banner.spec.ts` | "7: using the strip is not using a device, leaves no focus, and Space then plays the game" |
| The strip never gives a waiting remap its new key | `packages/shell/tests/journeys/controls-banner.spec.ts` | "7: a click, a scroll or a key on the strip is not the new key of a waiting action, and it keeps waiting" |
| A pad unplugged for a second takes the strip back to where it opened | `packages/shell/tests/journeys/controls-banner.spec.ts` | "8: a pad unplugged for a second takes the strip back where it opened; plugged in and pressed, back again" |
| The strip shows the controls of the screen in use: play, a menu, a slider, a waiting remap | `packages/shell/tests/journeys/controls-banner.spec.ts` | "9: each screen shows its own controls: play, a menu, a slider, a waiting remap" |
| The strip says Skip on the splash, and under Click to try what the first screen will show | `packages/shell/tests/journeys/controls-banner.spec.ts` | "9: on the splash, Skip; under "Click to try", what the first screen will show" |
| After a remap the strip shows the new key, and a swap on both actions | `packages/shell/tests/journeys/controls-banner.spec.ts` | "10: after a remap the strip shows the new key at once, and a swap on both actions" |
| The pad slide draws the pad's buttons as named pictures | `packages/shell/tests/journeys/controls-banner.spec.ts` | "11: the pad slide draws its buttons as pictures, each with its name" |
| Previous, Next, a swipe and the arrows change the slide | `packages/shell/tests/journeys/controls-banner.spec.ts` | "12: Previous and Next change the slide, dimmed at each end; so do a swipe and the arrows" |
| The strip follows a change to Spanish at once | `packages/shell/tests/journeys/controls-banner.spec.ts` | "13: in Spanish at once, with the words of every slide" |
| Long Spanish hints on a 320 px page scroll inside their slide, and nothing overlaps | `packages/shell/tests/journeys/controls-banner.spec.ts` | "13: eight long Spanish actions on a 320 px page scroll inside their slide, and nothing overlaps" |
| The strip works with the keyboard alone and is read out by a screen reader | `packages/shell/tests/journeys/controls-banner.spec.ts` | "14: Tab reaches Previous and Next with a focus ring; a screen reader hears the region, each slide and which is in use" |
| A pop-up sits at the bottom middle and covers no title, HUD part, button, control or Back, at every size | `packages/shell/tests/journeys/small-screens.spec.ts` | "notice covers nothing on the menu, Settings, pause and play" |
| In play the pause button is read aloud as "Pause" | `packages/shell/tests/journeys/small-screens.spec.ts` | "19: in play the pause button is read aloud as" |
| On a sideways small phone and in the 212 px box every menu, pause and win button shows without scrolling | `packages/shell/tests/journeys/small-screens.spec.ts` | "every button of the menu, pause and win screens shows whole without scrolling" |
| In English and Spanish the upright phone menu shows every button whole at each 10 px step from 200 to 300 px | `packages/shell/tests/journeys/small-screens.spec.ts` | "10c-menu: every menu button fits from 200 to 300 px in 10 px steps" |
| Taller boxes keep menus in one column | `packages/shell/tests/journeys/small-screens.spec.ts` | "20: at this profile's size a menu keeps one column" |
| With buttons two to a row, Up and Down walk them in order and Left and Right stay in a row | `packages/shell/tests/journeys/small-screens.spec.ts` | "Up and Down walk them in reading order and Left and Right stay in a row" |
| In the 212 px box the pause screen under "can't keep saves" shows the title, the notice and all of Resume | `packages/shell/tests/journeys/small-screens.spec.ts` | "the pause screen under the can't-keep-saves notice shows its title, the notice and the whole of Resume" |
| In a short box a scroll bar moves beside Settings and Accessibility without narrowing the rows, at all three text sizes | `packages/shell/tests/journeys/small-screens.spec.ts` | "10-cue: Settings and Accessibility draw a scroll bar in the framed 212 px box" |
| On the 360 by 203 phone picture the next episode’s words scroll above the pinned Main menu button | `packages/shell/tests/journeys/small-screens.spec.ts` | "10-d I2: on" |
| A short scrolled list has no top fade | `packages/shell/tests/journeys/small-screens.spec.ts` | "5-e: a scrolled list under 6em tall has no top fade, so the top and bottom fades never meet over its row" |
| In the example's 212 px frame with the notice up, every menu, pause and win button shows whole; the notice steps beside the screen | `packages/shell/tests/journeys/small-screens.spec.ts` | "with the notice up, in" |
| A list screen's main button stays in sight under its scrolling rows: with six languages "Go on" shows whole on opening | `packages/shell/tests/journeys/small-screens.spec.ts` | "with six languages shows its main button whole without scrolling" |
| A built game keeps the debug library's licence line | `packages/tools/tests/features/commands/debug-licence.test.ts` | "each chunk of the ?debug library in a built game starts with its licence line" |
| After a language is picked, "Keep it?" counts down from 10 and keeps it, by each way of the device | `packages/shell/tests/journeys/languages.spec.ts` | "counts down, and keeps it, by each way of this profile" |
| An arrow pressed the moment "Keep it?" is answered keeps its focus; the language's row is not put back over it | `packages/shell/tests/journeys/languages.spec.ts` | "an arrow pressed in the frame after "Keep it?" is answered keeps its focus" |
| Left alone, the count runs out and the language from before comes back | `packages/shell/tests/journeys/languages.spec.ts` | "1: left alone, the count runs out" |
| The other button, Escape and Back put the language from before back | `packages/shell/tests/journeys/languages.spec.ts` | "each put the language from before back" |
| A reload during the count starts in the language from before | `packages/shell/tests/journeys/languages.spec.ts` | "3: a reload 3 s into the count starts in the language from before" |
| A page hidden during the count comes back in the language from before | `packages/shell/tests/journeys/languages.spec.ts` | "edge: the page hidden 2 s into the count" |
| English loads only the Latin letters; a language's words and letters are fetched once, when picked | `packages/shell/tests/journeys/languages.spec.ts` | "5, 6, 14: English fetches no pack and only the Latin letters" |
| Japanese keeps Noto Sans JP with the top contrast and the dyslexia-friendly letters | `packages/shell/tests/journeys/languages.spec.ts` | "6: with the top contrast level and with the dyslexia-friendly letters" |
| While the words and letters are on their way, words show at once in the letters there are | `packages/shell/tests/journeys/languages.spec.ts` | "7: while the pack and the letters are held back" |
| Words or letters that fail to come show English, warn, and are tried again | `packages/shell/tests/journeys/languages.spec.ts` | "edge: a pack and letters that fail show English" |
| The Latin letters failing at start-up still reach the menu | `packages/shell/tests/journeys/languages.spec.ts` | "edge: the Latin letters failing at start-up still reach the menu" |
| Offline, a language already fetched changes without fetching | `packages/shell/tests/journeys/languages.spec.ts` | "edge: once a language is there, changing language offline fetches nothing" |
| The Language screen with six languages fits at each text size and with the dyslexia-friendly letters | `packages/shell/tests/journeys/languages.spec.ts` | "8: the Language screen with six languages, at each text size" |
| In the example's short box the language list and the question fit | `packages/shell/tests/journeys/languages.spec.ts` | "8: in the example's short box" |
| A press on a language shows its words in under 100 ms | `packages/shell/tests/journeys/languages.spec.ts` | "14: a press on a language puts its words on screen in under 100 ms" |
| A built game carries each font and each language pack as a file of its own, none of them loaded first | `packages/tools/tests/features/commands/languages-built.test.ts` | "each font and each pack of a built game is a file of its own" |
| In ?debug&rules, the Rules tab shows the tick, rule and trigger when a key opens a gate | `packages/shell/tests/journeys/debug-window.spec.ts` | "Rules shows the gate opening once during play" |
| ?debug starts folded as a slim "Debug" bar, clear of the HUD's chip, the pause button and the on-screen controls, at its own size and in the 212 px box | `packages/shell/tests/journeys/debug-window.spec.ts` | "21: folded in" |
| A tap opens the debug window, a drag moves it and it stays whole on the page, another tap folds it | `packages/shell/tests/journeys/debug-window.spec.ts` | "21: a tap opens it with its lines, a drag to the far corner keeps it whole on the page, a tap folds it" |
| The debug window's buttons sit above its lines, where they were on the menu, in play | `packages/shell/tests/journeys/debug-window.spec.ts` | "22 (DBG-b): Hold still, Step one tick and the game’s buttons are where they were on the menu, 1 s into play" |
| The debug window's Speed line runs the game at 25%, says so on its first line, and Normal puts it back | `packages/shell/tests/journeys/debug-window.spec.ts` | "22: the Speed line, set on the menu, runs the round at 25% and puts it back with Normal" |
| The debug window's Speed line runs the game at 10 times | `packages/shell/tests/journeys/debug-window.spec.ts` | "22: the Speed line, set to 10 times on the menu, runs 180 ticks in the round’s first 0.3 s" |
| With the debug library's fetch failed, the game still starts and plays | `packages/shell/tests/journeys/debug-window.spec.ts` | "a slow network: with the debug library’s request failed, the game still starts and plays" |
| A game that lists loading tips shows one under the loading bar, then the menu as soon as the files are in | `packages/shell/tests/journeys/loading-tip.spec.ts` | "slow files: one of the game's tips shows under the bar" |
| The loading tip is in the player's language | `packages/shell/tests/journeys/loading-tip.spec.ts` | "the tip is in the player's language" |
| A game with no loading tips shows the bar alone | `packages/shell/tests/journeys/loading-tip.spec.ts` | "a game that lists no tips shows the bar alone" |
| A level saved while a game is being made (npm run dev) is the one New game plays, with no page load | `packages/shell/tests/journeys/live-content.spec.ts` | "a level changed on the menu is the one New game plays" |
| A star moved in the level file while playing moves in the game within 2 s, and play goes on | `packages/shell/tests/journeys/live-content.spec.ts` | "a star moved in play is where the file says within 2 s" |
| A content file with a mistake shows the card "A file has a mistake" while the game plays on; fixed, the card goes | `packages/shell/tests/journeys/live-content.spec.ts` | "a file with a mistake shows the card while the game plays on" |
| An editor that saves in two writes: the half file shows the card, the whole one takes it away | `packages/shell/tests/journeys/live-content.spec.ts` | "an editor that saves in two writes" |
| The mistake card sits whole at the bottom of the game, clear of the HUD and pause; its cross closes it | `packages/shell/tests/journeys/live-content.spec.ts` | "the card sits whole at the bottom of the game" |
| A changed screen file loads the page again | `packages/shell/tests/journeys/live-content.spec.ts` | "a changed screen file loads the page again" |

## Online rooms

| Journey | Test file | Test |
| --- | --- | --- |
| Wait together at a portal while a slow disk finishes | `packages/shell/tests/features/online-play/match.test.ts` | "both peers resume at the same portal tick with the same recording after a slow load" |
| Keep legacy rooms separate from protocol 3 | `packages/rooms/tests/barrier.test.ts` | "old clients can play together but cannot mix versions or open a load barrier" |
| Explain a silent protocol mismatch | `packages/shell/tests/features/online-port/demo.test.ts` | "an open protocol 3 connection with a silent old server reports the update message" |
| Friends start a match, reconnect and recover after their games disagree | `packages/rooms/tests/server.test.ts` | "local WebSockets carry a match through a lost line, resync and both endings" |
| Two tabs share a room without a server | `packages/rooms/tests/same-browser.test.ts` | "two ports meet through BroadcastChannel without a server" |
| A sixth try gets `onlineTooManyTries` even with a valid code, which works again after a minute | `packages/rooms/tests/protocol.test.ts` | "after five misses every join is refused for the rest of the minute" |
| A same-browser port ignores sends and repeated closes after it closes | `packages/rooms/tests/same-browser.test.ts` | "closing twice and sending after close are harmless" |
| The same-browser host refuses excess connections and recovers when one closes | `packages/rooms/tests/same-browser.test.ts` | "the host refuses an excess connection once and accepts it after another closes" |
| The game check requires two places and a way to connect | `packages/tools/tests/features/check/online.test.ts` | "online play needs two places and a transport" |
| Installing the shell works before rooms is published | `packages/shell/tests/build.test.ts` | "installing and importing the shell does not require rooms" |
| Online settings reject misspelled keys | `packages/tools/tests/features/check/online.test.ts` | "online settings reject unknown keys even with a valid transport" |
| Waiting identifies a disconnected player before an empty place | `packages/shell/tests/features/online-play/match.test.ts` | "waiting names the held place before a lower empty place" |
| Only a stale token triggers a fresh join | `packages/shell/tests/features/online-play/match.test.ts` | "only a stale return token permits a second join without a token" |
| The demo connects without loading the Colyseus client | `packages/shell/tests/features/online-port/demo.test.ts` | "neither importing the adapter nor running the demo loads the SDK" |
| Join by code, ready up, recover a split, reconnect and replay in Node | `packages/shell/tests/journeys/online.spec.ts` | "O11 and O15 · two browsers share a room and replay a confirmed match" |
| Measure the worst full rollback step on the computer | `packages/shell/tests/journeys/online.spec.ts` | "O7 · full twelve-tick correction" |
| Type, point or use a gamepad to enter a room code | `packages/shell/tests/journeys/online.spec.ts` | "O3 · one grid accepts a pad, arrow keys, pointer and typing" |
| The online controls strip switches between touch and keyboard hints | `packages/shell/tests/journeys/online.spec.ts` | "O4 · the online controls strip follows touch and keys in play" |
| A local disconnect clears the waiting player's mark | `packages/shell/tests/journeys/online.spec.ts` | "O12 · losing your connection replaces the wait for Player 2 without a player mark" |
| Read all sixteen notices on a small phone and all nine dialogs in landscape at Bigger text | `packages/shell/tests/journeys/online.spec.ts` | "O12 · every notice fits at Bigger text in its longest language" |
| Show the rate limit after five incorrect room codes | `packages/shell/tests/journeys/online.spec.ts` | "O12 · the sixth wrong code is refused" |
| Play without installing room packages | `packages/shell/tests/journeys/online.spec.ts` | "O13 · single and local games never load room transports" |
| Both players can replay the same match after late inputs | `packages/shell/tests/features/online-play/match.test.ts` | "late inputs roll both peers back and both recordings replay identically in Node" |
| A dropped player returns, leaves and joins again | `packages/shell/tests/features/online-play/match.test.ts` | "a five-second outage returns by token, a leave frees the place and a drop-in comes back" |
| A third disagreement returns the players to the same room | `packages/shell/tests/features/online-play/match.test.ts` | "both sides replace a split on capture or restore, and a third split keeps the unready room" |

## Learning and contributing

| Journey | Test | Evidence |
| --- | --- | --- |
| Compile the published examples | `tests/docs-code.test.ts` | TypeScript examples compile against the public declarations |
| Check public API documentation | `tests/audit-tsdoc.test.ts` | every public export documents its purpose and parameters and beginner calls have examples |
| Recreate a guide picture | `tests/guide-pictures.test.ts` | Every guide links its picture, source and shot command |
| Check public signatures | `tests/api-docs.test.ts` | API pages match the exports and signatures of every package |
| Keep private imports and network calls out of games | `tests/open-boundary.test.ts` | planted private imports and network calls fail the open boundary |
| Bring a fork through review | `tests/scripts/check-private-names.test.ts` | refuses an empty or missing secret |
