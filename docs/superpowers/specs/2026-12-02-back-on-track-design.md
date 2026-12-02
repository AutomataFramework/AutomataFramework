# Back on track: one thing at a time, an example for every feature, the test games last

A doc (lane 1). It replaces the roadmap order in `queue.md` from here on. Written in the thread "Rethink the 3D
stage and examples" (Opus 5.5, medium) from the owner's words of 2026-12-02 02:46 to 02:51 UTC.

## Why

The owner played the 3D stage (pull request #72) and found it "kind of a mess", and said where the order went
wrong (all 2026-12-02 UTC):

- 02:46 "I also think we need examples for EVERY feature; the test game should've been last for both 2D and 3D".
- 02:47 "it was a mistake to do 3 slices in parallel, one thing at a time, but multiple threads for that one thing".
  This replaces the 23:38 UTC (12-01) rule "do things by the slice".
- 02:48 "let's discuss how we'll get back on track, core -> 2D -> 3D", and "split it" for #72.
- 02:49 "saves one example": one example per feature area, not one per behaviour.
- 02:50 "yes" to the example's shape below, "but keep in mind, examples go on the website, we just won't launch it
  yet"; 02:52 "we already have the mockup of how website should look with examples"; 02:53 "Examples page on
  preview builds only", then 02:54 "we'll have them go live as we complete the batch, let's get all of core up
  first before proceeding".
- 02:58 "we were supposed to use software engineering patterns beyond just Game Programming Patterns", and 02:59 "and
  software architecture design patterns".

What was wrong with #72, from a walk of its preview (screenshots a few seconds apart, 02:48 UTC,
`/mnt/project-files/rethink-3d/`): the scene is hard to read (flat grey floor, plain slabs, no shadows, the player a
red keyhole); the camera changes mode with no warning (shoulder, then top-down, then a cutscene framed on almost
nothing, then a far fixed view); past the gate the player stopped moving (two screenshots three seconds apart, ticks
1,337 and 1,582, are the same picture); and it is 110 files in one pull request (3D drawing, physics, three
cameras, cutscenes, glTF and a test level), whose review found six important problems and which now conflicts with
`main`. The root cause is order: the test level was built at the same time as the features it tests, so no
feature was ever seen on its own.

## Goals

- One sequence. One step runs at a time; several threads may work on that step (Framework, Examples, Site), never on
  the next one.
- Every feature area has one example in AutomataFrameworkExamples, and a row and page for it on the website (preview builds only).
- Core first, then 2D, then the 2D test game, then 3D, then the 3D test game.
- #72's work is kept, moved into the 3D steps one feature at a time.

## Non-goals

- No new framework features before the sequence reaches them. Online (1d), buying (1f) and Beautify (1g) come after
  the 3D test game.
- No other change to the live website: its home page and waitlist stay as they are.
- No redesign of the 3D features in this doc: each 3D step gets its own short spec when the sequence reaches it,
  starting from what the owner found messy (asked then, with the feature on screen).

## Anti-goals (a failure even if it works)

- Two steps in flight at once, or a step called done whose example is not merged and playable.
- An example that needs the test game, or another example, to make sense.
- An example that shows on the live website before its batch is finished.

## What a step is

A step is one feature area. It is done when all of these are merged to `main` and green:

1. **The feature** in Framework, built or finished (most core features are built already; their step may only fix
   what the example shows is wrong).
2. **Its example** in AutomataFrameworkExamples, `examples/<area>/<name>/`: a tiny playable page that shows that one
   feature with as little else as possible, with its own preview link on its pull request. Saves, for instance: a dot
   you move, a Save button and a Load button, and a reload that brings the dot back where you left it. It follows the
   drunk-grandma test like any screen.
3. **Its readme**, `examples/<area>/<name>/README.md`: what it shows and how it was made, short enough that an agent
   can copy from it.
4. **Its row and page on the website** (AutomataFrameworkSite), as the owner's mockup shows (below): on preview
   builds while its batch is built, live when the batch is done.
5. **Its feature-map rows** in Framework and Examples, each with its test.

Threads for one step: one per repo the step touches, started together, at most 3 writing code (Settings). The next
step starts only when this one is done. A pull request that the step needs outside its own feature (a bug fix in
core found by the example) is part of the step.

## The order

| # | Step | Builds on | Example today |
|---|---|---|---|
| 1 | The page around the game: start-up, languages and fonts, the browser around the game, screen parts, the sound mixer, `?debug`, graphics and loading (1b B, pull request #68, review passed) | nothing | none |
| 2 | Game loop and state | 1 | `core/open-a-window` (gets its readme and its row on the Site) |
| 3 | Input: touch, pad, keys, mouse and Mac trackpad, remapping | 2 | `input/move-by-touch`, `input/move-by-gamepad` (one example for the area: they merge into one) |
| 4 | Accessibility and settings: the presets, cues in sight and sound, narrated menus | 3 | none |
| 5 | Saves: save, autosave, load from a file | 2 | none |
| 6 | Sound | 2 | none |
| 7 | Languages: English and Spanish, words, fonts | 1 | none |
| 8 | Record and replay | 2 | none |
| 9 | Content files: the kinds, plain-word mistakes | 2 | none |
| 10 | Episodes and editions (1e, merged #67) and its follow-ups (damaged saves get their own words); then **the core batch goes live** on the site | 5, 9 | none |
| 11 | 2D shapes | 2 | `shapes/draw-shapes` |
| 12 | 2D sprites | 11 | none |
| 13 | 2D text | 11 | none |
| 14 | **The 2D test game**, walked on the owner's iPad (the old "P5 and the Ruken test game" row); then **the 2D batch goes live** | 1 to 13 | the test game |
| 15 | 3D drawing and glTF models, and the stage as a Strategy (from #72) | 14 | none |
| 16 | Physics (from #72) | 15 | none |
| 17 | Over-the-shoulder camera (from #72) | 16 | none |
| 18 | Orbit camera (from #72) | 16 | none |
| 19 | Fixed camera on a rail (from #72) | 16 | none |
| 20 | Cutscenes (from #72) | 15 | none |
| 21 | **The 3D test game**; then **the 3D batch goes live** | 15 to 20 | the test game |
| 22 | Then online (1d), buying (1f), Beautify (1g), in an order the owner picks then | 21 | |

Steps 2 to 10 are core features already built; their work is mostly the example, the readme and the Site row, so they
go fast. The splat spike (Examples #46) stays a spike; fitting splats into 2D is not in this order until the owner
asks.

## Pull request #72

Closed, not merged, once this doc merges, with a comment pointing here. Its branch `claude/project-thread-ezzm7j`
stays (closing deletes nothing, and git keeps it), so steps 15 to 20 copy its parts: the stage interface, the
`physics` package, the `3d` package's drawing and glTF reader, each camera mode, the cutscene player and the shell's
Skip layer, with the audit fixes (I1 to I5) already in. Each copy comes with its own example and is reviewed on its
own. Its spec (`2026-12-02-3d-stage-design.md`, on that branch only) is the starting point for those steps' specs,
together with the four problems found in the walk above and the open nits of its audits (N1, N2, N5 to N13).

## Pull request #68

Step 1. Its review passed; it lands as the first step, then the owner's 1b B example follows in the same step.

## The website

The look is the owner's existing mockup, "Automata website mockup" (Claude Design canvas,
https://claude.ai/artifact/YZB434aiwJ2Ab9JJMeZXzq, artboard "Home: name, waitlist, examples", 2026-11-27). In it the
home page has an examples block under the waitlist: a list of examples on the left, grouped (Start here; Menus and
screens; 2D; 3D; Sample games), and the picked example running on the right with its name, one line, its address
`automataframework.com/examples/<name>/`, "Play full screen" and "See its files". On a phone the example comes first
and the list becomes one row of names you swipe. The mockup's build notes hold too: each example has its own address
`/examples/<name>/` that opens with it picked, each gets its own share title and picture, and only examples that
exist that day are shown. Where the mockup's copy says the sample games "grow with each step", the owner's newer
word (test games last) wins; that line is rewritten when the sample games exist.

**Going live in batches** (owner, 02:54 UTC, replacing the 02:53 "preview builds only"): "we'll have them go live as
we complete the batch, let's get all of core up first before proceeding". The batches are core (steps 1 to 10), 2D
(steps 11 to 14) and 3D (steps 15 to 21). While a batch is being built, its examples show on the Site's preview links
only. When the batch's last step is done, its examples go live on the real site, and only then does the next batch
start. The first live batch is core: steps 1 to 10, features and examples, live on the site before step 11 begins.
The live deploy is lane 3 on the Site; the owner's 02:54 line is the word for going live at each batch's end, kept
in `history.md` as a standing permission scoped to "put a finished batch's examples live". The home page and
waitlist stay as they are; only the examples block and the `/examples/<name>/` pages are added.

Each step adds its example's row and page, so the block never falls behind. How the Site gets the built examples
(copied in at build time, or loaded from the Examples previews) is the first Site thread's call, in its pull
request's plan. The block itself is added in step 2, the first step with an example. The mockup's group names map to
the order: Start here (steps 1 to 3), Menus and screens (4 to 10), 2D (11 to 13), 3D (15 to 20), Sample games (14,
21); the first Site thread may refine the grouping.

## Patterns

The rule (owner, 2026-12-02 02:58 and 02:59 UTC, restating 2026-12-01 16:34) has three parts, each used wherever it
fits:

- **Software design patterns**: the Gang of Four patterns (Strategy, Adapter, Observer, Command, Facade, Memento and
  the rest), dependency injection, Repository and the like.
- **Software architecture patterns**: layered, ports and adapters (hexagonal), plugin (microkernel), event-driven,
  entity-component-system as an architecture, pipes and filters, event sourcing.
- **Game programming patterns**: https://gameprogrammingpatterns.com/contents.html, the reference only for the
  game-specific ones.

Each step names its patterns below. Its builder checks them against the code, names them in the example's readme
and in its pull request, and drops one that does not fit with a line saying why, never forcing it in.

| Step | Architecture | Design | Game |
|---|---|---|---|
| 1 Page around the game | Layered (shell over core), event-driven (the bus) | Facade (`startGame`), Mediator (the flow), Abstract Factory (screen parts) | |
| 2 Game loop and state | Layered, ECS (Koota) | Dependency injection (the clock) | Game Loop, Update Method, Double Buffer |
| 3 Input | Ports and adapters (one adapter per device) | Adapter, Chain of Responsibility (remap, then action) | Command |
| 4 Accessibility and settings | Event-driven | Decorator (presets over settings), Strategy (cue by sight, sound or speech), Observer | |
| 5 Saves | Ports and adapters (storage behind a port) | Memento, Repository (slots), versioned migration | |
| 6 Sound | Event-driven | Facade (the mixer), Observer | Event Queue, Service Locator |
| 7 Languages | Plugin (a language is a pack) | Strategy, Proxy (words loaded when needed) | |
| 8 Record and replay | Event sourcing | Memento, Command | Command |
| 9 Content files | Pipes and filters (read, check, build) | Registry, Factory Method, validation at the boundary | Type Object, Data Locality |
| 10 Episodes and editions | Plugin (an episode is a pack) | Specification (what an edition opens), Chain of Responsibility (save carry) | Type Object |
| 11 2D shapes | Layered (2d over core) | Builder (draw calls), immediate-mode API | Object Pool, Dirty Flag |
| 12 2D sprites | Ports and adapters (PixiJS behind the package) | Adapter, Flyweight | Object Pool |
| 13 2D text | Ports and adapters | Adapter, Flyweight | Flyweight |
| 14 2D test game | Composition: only the examples' parts | whatever the examples used | whatever the examples used |
| 15 3D drawing and glTF | Layered (3d over core), ports and adapters (renderer) | Strategy (the stage), parser at the boundary | Object Pool, Dirty Flag |
| 16 Physics | Plugin (microkernel parts registry), ports and adapters (Rapier) | Memento (snapshots) | Component |
| 17 to 19 Cameras | Ports and adapters (Klipp) | Strategy (a mode), Template Method (shared rig) | Type Object, State |
| 20 Cutscenes | Event-driven | Interpreter (the step list), Observer | Command, State |
| 21 3D test game | Composition: only the examples' parts | whatever the examples used | whatever the examples used |

## Calls made in writing (the owner may overrule any)

- **Step 1's example** is `core/page-around-the-game`: an empty game inside the shell, showing start-up with the
  language picker first, the loading screen, the sound mixer and `?debug`. #68 merges first, then the example.
- **Input and accessibility (1b A) are already built**: #70 merged at `ea753d7`. Steps 3 and 4 add their examples
  only, so nothing from 1b A is in flight.
- **The iPad walk in step 14 is not a gate**: it is run by the owner, or written "assumed to pass, not tested"
  (owner, 2026-12-01 19:31 UTC). A problem it finds later becomes a fix in the step running then.
- **Where the test games live**: the shell's fixture (`packages/shell/tests/fixtures/test-game/`) stays a test
  fixture for the shell's journeys. Step 14's 2D test game is a real game in AutomataFrameworkExamples `games/`,
  made from the examples, plus the Ruken walk the old row named. Step 21's 3D test game sits beside it.
- **Preview links already exist**: Framework #71, Examples #48 and Site #151 are merged, so step 2 does not wait.

## Left to each step's builder

- The example's exact look and words, inside the shape above.
- For steps 2 to 13, whether the feature needs changes; a gap the example shows is fixed in the same step.
- The 3D steps write their own short spec when the sequence reaches them.
