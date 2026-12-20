# Roadmap step 14b: story (rows 14-talk, 14-director, 14-journal, 14-tips, 14-access and 14-ngplus)

**Status, 2026-12-19.** Drafted. The step 14b pre-spec audit asked fifteen design questions and recommended an
answer to each. The owner was away, and the owner's word of 2026-12-19 was "go with recommendations until I wake
up". This spec takes the fifteen recommended answers and the three combined examples, and records them, with every
smaller call, under
[Calls made under overnight recommendation authorization](#calls-made-under-overnight-recommendation-authorization),
so the owner can keep or overrule each one on waking. Three of them narrow or set aside something the owner said,
and that section lists them first. Nothing is built. Every new screen and screen part waits for a mockup and the
owner's approval. The units that draw nothing new start first, after step 14a's first unit.

**Revised, 2026-12-19.** An independent audit read this spec against `main` dce00a89, which holds step 14's units
U-1 and U-2. It found five places where the plan did not meet the code and five smaller ones. All ten are fixed
here and listed under [Calls made in the revision](#calls-made-in-the-revision). While the revision was written,
step 14's last open pull request, #306, merged too. Every count and list below is `main` 03c0f706's, which holds
all of step 14's U units.

**Revised, 2026-12-19, after the owner approved the mockups (rev 5).** Four things changed, and this revision folds
each in. The owner approved the step 14b mockups at rev 5, answered its three open calls, and the design review
added build notes. They are in [What the approved mockups changed](#what-the-approved-mockups-changed), which holds
wherever an older sentence in this spec disagrees with it. The owner chose one package for the game pieces,
`@automataframework/extensions`: this step's five features and the parts that draw them are built there, and
`Game.holds` and `Game.plus` stay in core. The `"show"` rules of the [extensions and HUD
spec](2026-12-19-extensions-and-aaa-hud-design.md) replace step 14a's fixed show table and its planned
`context-show` part. And unit Y-0 is merged on `main`, in pull request #323: `rule-parameters`, `access-rows`,
`episode-run` and `speech` are parts of their own at `main` 4887a744, so "nothing is built" above is true of
everything after Y-0.

Sources: `docs/superpowers/roadmap-details.md` rows 14b, 14-talk, 14-director, 14-journal, 14-tips, 14-access,
14-ngplus, 20-t and 20-q; `docs/queue.md` item 4; `docs/owner-rules.md` lines of 2026-12-01 16:34 UTC and
2026-12-02 02:58 UTC (patterns of three kinds), 2026-12-08 13:10 UTC (a mockup before new UI), 2026-12-09 05:04 UTC
(six languages), 2026-12-09 05:32 UTC (drop-downs, not tabs, where options are many), 2026-12-09 14:23 UTC (over
budget: split, never raise), 2026-12-13 (every feature usable through code), 2026-12-16 02:25 to 02:42 UTC (the
rows themselves, the Journal's tabs, sequences moved up beside dialogue) and 2026-12-17 (design questions before a
spec); `AGENTS.md`; `REVIEW.md`; the [step 14 spec](2026-12-19-step-14-game-pieces-design.md), the
[14-paths spec](2026-12-19-step-14-paths-design.md) and the
[step 14a spec](2026-12-19-step-14a-select-and-screens-design.md). Code read at `main` 03c0f706, which holds step
14's units H-1 and U-1 to U-5 and the step 14a spec: `packages/core/src/features/{context,game,rules,goals,haptics,
popups,hints,cues,saves,plays,rollback,input,brains,paths,levels,life,content,timers,state-machine}/`,
`packages/core/src/index.ts`, `packages/shell/src/features/{formats,bus,settings,shows,access,remap,banner-hints,
strip,controls-screen,player-controls,saves-screen,fold,hint-look,hint-hold,row-notes,credits,screens,
play-overlays,root,flow,next-episode,round,preload,play-input,retry-point,play,screen-focus,navigation-options,
room-navigation,navigate,host,make-host,start}/`, `packages/shell/messages/en.json`,
`packages/shell/tests/parts.ts`, `packages/tools/src/features/check/`, both `architecture.test.ts` files,
`tests/lib/layers.ts` and `scripts/check-line-budgets.ts`. No pull request of step 14 was open when
the revision was finished.

**Goal:** a game gets talks with choices, sequences that play a scene step by step, a Journal to look back in,
tips that show once, four accessibility extras and New Game+. Each is a small core piece a game calls from code or
JSON and a shell piece a player sees. Every piece saves, loads, replays and plays online to the same state hash.

**Architecture, in one paragraph.** A talk and a sequence are plain data in the game's state: which card and line
is open, and which step is running. They advance on ticks, so they never stop the ticks. While one runs, core holds
that player's controls with one new question it asks the game as each tick begins, `Game.holds`. A press in the
talk box is a command on that player's next input, as a menu press is in step 14a. Which line is said, when a wait
ends and whether a choice is open are the rule conditions step 10a already has, read through the one rule manager,
with no second rule system. What the player looks back at is facts in the same `RuleMemory`: goals done, things
found and tips seen are flags, and the difficulty is one quality. The talk log is the one new list, kept in the
state and bounded. What a player only sees or hears (a subtitle, a tip on the screen, a voice reading a line) stays
outside the state, as step 14's feedback does.

**Tech stack:** no new dependency. Reading aloud uses the browser's `speechSynthesis`, as the menus do today.

## Product decisions

The fifteen answers below are the pre-spec audit's recommendations, taken under the overnight authorization. The
[calls section](#calls-made-under-overnight-recommendation-authorization) repeats each with its reason and what
overruling it would change.

1. **An open talk.** It is plain data in the state for each player. Next and a choice ride `PlayerInput.commands`.
   Only a rule or code starts a talk.
2. **A sequence and the pause.** A sequence holds the player's controls, not the ticks. Core asks the game
   `Game.holds(state, player)` and empties that player's `down` and `sticks`, never the `commands`.
3. **Who is held.** Each talk names one player. Each sequence names one player, or nobody, which holds everyone.
   An online match never stops.
4. **The Talk log.** Bounded to the newest 300 lines. It keeps message names, not words, one log for each save.
5. **Storylets.** One `dialogue` kind. A card opens by `talk.start` or, with `"opens": "auto"`, by itself when its
   conditions pass.
6. **Names.** Five kinds (`dialogue`, `sequence`, `found`, `tips` and `difficulty`), five action prefixes and four
   fact prefixes become the framework's.
7. **Step 20's camera steps.** A closed set of step types in the schema, and one registry for named steps, which a
   later step fills under a prefix of its own.
8. **Skip.** The core half is built here, with no UI: a `skippable` sequence, `skip` and a `sequences.skip`
   command.
9. **Difficulty.** Kept in the state as the quality `difficulty`, set by a command. The device remembers the last
   pick. The row is dimmed in an online match.
10. **Reading game text aloud.** A second switch, apart from "Read menus out loud", and one speech queue.
11. **Subtitles.** Three settings: on or off, a size and a background. The speaker is named in words. A line lasts
    by the game's tick.
12. **Hold or toggle.** The one list for each player that core already applies to every device. Each row of the
    Controls screen gains its own switch.
13. **New Game+.** A new `Game.plus` returns what is kept. The save is marked. The offer is a screen the shell
    makes, after the credits.
14. **A tip.** It never stops play. One shows at a time. It leaves when the player does what it names, or after
    8 s.
15. **The Journal's four tabs.** Four icons at every width, with the word on the open one. They are one strip,
    but for a short box, where they sit two to a row. The owner
    approved it with rev 5 of the mockups, and the second drop-down is gone.

Three combined public examples replace one example per row, for step 14b only, as steps 14 and 14a did.

| Example | Shows | Rows |
|---|---|---|
| **Talk it over** | Use on a ferryman opens a talk. The line depends on facts. A choice changes a fact and the next line. A storylet opens by itself at the dock. A short sequence walks him to the boat, waits, says a line and hands over a ticket, and resumes at the same step after a save | 14-talk, 14-director |
| **Look back** | Select's Journal with all four tabs: a goal chain with an optional goal, three notes to find, the talk log filling as the player speaks, and two tips that each show once with their live button and can be read again | 14-journal, 14-tips |
| **Play it your way** | A short run with a spoken guide: subtitles with a size and a background, game text read aloud, the difficulty changed in the middle, a held action switched to a toggle on keys and a pad, then a win, the credits, the New Game+ offer and a marked save that starts harder with what was kept | 14-access, 14-ngplus |

## Scope

| Row | Built here |
|---|---|
| 14-talk | the `dialogue` kind, the card picked by conditions with the most specific winning, lines that change facts and offer choices, storylets as the same card, the talk box, and the log every line goes to |
| 14-director | the `sequence` kind, eight step types, a registry for named steps, the control hold, a run that resumes at its step after a save, and the core half of skip |
| 14-journal | the `journal` tab of the Select menu with four inner tabs (Goals, Found, Talk and Tips), each one a game can leave out, and the `found` kind for notes and collectibles |
| 14-tips | the `tips` kind, a tip that shows once for each save with its live button, fired from a rule or from code, and the Journal's Tips tab |
| 14-access | (a) difficulty levels a game lists, changed at any time from settings. (b) Tap instead of hold for each action, on keys and pads too. (c) Game text read aloud. (d) Subtitles for spoken lines that name the speaker, with a size and a background |
| 14-ngplus | `Game.plus`, a start that counts the cycle, a save marked with it, the offer after the credits and the main menu's button |

### Out of scope

- Step 20's rows. Camera steps, the hold-to-skip ring and its "Skip?" question arrive there. This spec leaves room
  for each. See [What step 20 adds](#what-step-20-adds).
- A sequence that holds nobody. A scene that plays while the player walks freely is a brain or a rule, which step
  14 has.
- Portraits, voices recorded as sound files, and text that types itself out letter by letter. A line is words and
  a speaker's name.
- A branching editor. Dialogue is JSON or code. World's editor reads the same file later.
- A second rule system. Every condition in a card or a step is a rule condition, and every change a rule action.
- A list of bindings for each device. Decision 12 keeps the one list core has.
- Difficulty picked for each player in an online match.

## Patterns

| Pattern | Kind | Where |
|---|---|---|
| Command | design | `talk.next`, `talk.choose`, `sequences.skip` and `difficulty.set` are each a `Command` on `PlayerInput.commands`, run by a registered rule action |
| State | design | an open talk is a card and a line. A sequence's run is the step it is on. Each moves on by one rule, from plain data |
| Strategy | design | how a step runs and how it finishes when skipped, one entry for each step type |
| Observer | design | the shell's bus carries `feedback` and the new `say` to the parts that draw and the voice that reads |
| Composite | design | the Journal is a Select tab with tabs of its own and answers the same three calls every tab does, so it nests with no special case |
| Type Object | game | a card's, a step's, a found thing's, a tip's and a difficulty level's line in its content file |
| Blackboard | game | the one `RuleMemory` every condition reads and every `then` writes |
| Event Queue | game | the feedback list's two new lines, `line` and `tip`, which the shell takes once a frame |
| Game Loop | game | the hold is read once as a tick begins, from the state alone, so a replay and a peer mask the same inputs |
| Ports and adapters | architecture | the shell reads talks and the hold through step 14a's `GamePort`. Node has no adapter and needs none |
| Data-driven content kinds | architecture | `dialogue`, `sequence`, `found`, `tips` and `difficulty`, each also buildable in code |

## The control hold

This is decision 2. It comes first because a talk and a sequence both use it.

Step 14a's pause holders stop the ticks, and only the page's own screens and the debug window hold them. A talk or
a sequence cannot be one, because its waits are ticks and its place is in the state: stopping the ticks would stop
the sequence itself. It holds the player's controls inside the game instead.

### The shape

In `packages/core/src/features/game/game.ts`, on `Game`, beside step 14a's `command`.

```ts
export type Game<GameState> = {
  // ...as today
  /** True while the game itself holds this player's controls: a talk, a sequence. It reads the state only. */
  holds?(state: State<GameState>, player: number): boolean
}
```

A game that uses talks and sequences writes one line.

```ts
holds: (state, player) => talkHolds(state.game.talks, player) || sequenceHolds(state.game.sequences, player),
```

### How a tick reads it

`step` asks `holds` for each player in `state.players` as the tick begins, before the commands run and before
anything reads an input. It hands the answers to `setInputs`.

```ts
/** `held[player]` true: the game reads that player's `down` and `sticks` as empty this tick. */
export function setInputs(inputs: Inputs, held?: readonly boolean[]): void
```

The inputs as they were sent are never changed. The context keeps them where it keeps them today, and gains a
second pair beside them: the same inputs as the game reads them.

```ts
export type Context = {
  /** This tick's inputs and the last, as sent. A recording and a rollback read these. Not changed by a hold. */
  now: Inputs
  before: Inputs
  /** The same two as the game reads them: a held player's `down` and `sticks` empty, a masked action left out. */
  seen: Inputs
  seenBefore: Inputs
  /** Each player's actions kept out of `seen` since a hold ended, until each is up. Not part of the state. */
  masked: string[][]
  // ...the rest as today
}
```

`setInputs` sets `now` to the very `inputs` it was given, as today, and makes `seen` from them.

| A held player's | Reads in `seen` as |
|---|---|
| `down` | empty |
| `sticks` | empty |
| `commands` | as sent, so `talk.next` and `sequences.skip` still arrive |
| `early`, `away` | as sent |

When no player is held and nothing is masked, `seen` is `inputs` itself, with no copy. A game with no `holds`
runs exactly as it does today.

Three readers move to `seen`.

- `isDown`, `wasPressed`, `takePress`, `heldTicks` and `stick` read `seen` and `seenBefore`, and the presses
  `takePress` counts are counted from them. No game code checks for a hold.
- `step` hands `seen` to `updatePlayers`, to the `input`, `update` and `late` groups and to `game.update`, where
  it hands `inputs` today. A system that reads its `inputs` value is held like one that calls `isDown`.
- `drawFrame` hands `seen` to the `draw` group.

Three readers stay on `now`, so nothing of theirs changes.

- A `Play` and a round record the inputs as sent.
- Rollback predicts a late player's input from `now` (`ring.resolve`), compares a late input with `now`
  (`ring.correction`) and records `now` (`session.confirm`).
- Step 14a's commands are read from the inputs as sent.

The order of one tick is then: read the holds from the state, set the inputs, stop if the game has an outcome,
run the commands, `updatePlayers`, then the groups as today.

Two consequences are fixed here.

- **The tick a hold begins.** A rule that starts a talk runs inside a tick, after that tick's inputs were read. The
  hold starts with the next tick.
- **The tick a hold ends.** A command that closes a talk runs after that tick's holds were read. That tick is
  still held.

### A press never crosses a hold

A player who pressed Use to close the last line still has a finger on Use when the hold ends. Read plainly, that
would be a fresh press, and the game would open the talk again.

Core keeps, for each player, the actions that were down when a hold last ended. This is `masked`, above.

- While a player is held, `masked[player]` is that input's own `down`, as sent.
- On a tick the player is not held, `seen` leaves the masked actions out of `down`, and an action leaves `masked`
  on the tick it is up in the inputs as sent.
- A stick is read again at once, so a player who held a direction through a talk walks on.

`seen` and `masked` travel where `presses` travels. `reset` empties them. A `Memento` carries both beside the
`now` it carries today, so a rollback correction and a seek in a replay read the same masked inputs. It needs no
`seenBefore`, as it needs no `before` today: the next `setInputs` makes each from the one kept. A load starts
`masked` empty, as it starts `presses` empty today.

### Replay, rollback and online

| Place | Change |
|---|---|
| `core/src/features/game/tick.ts` | `step` reads the holds, passes them to `setInputs`, and hands `seen` on where it hands `inputs` today. `drawFrame` hands `seen` on too |
| `core/src/features/game/game.ts` | `Game.holds`, `setInputs`' second value, the mask, and the five input calls, which read `seen` |
| `core/src/features/context/context.ts` | `seen`, `seenBefore` and `masked`, made empty by `createContext` and `reset` |
| `core/src/features/plays/memento.ts` | `Memento` gains `seen` and `masked`. `mementoOf` copies them and `restoreMemento` puts them back. `now` stays the inputs as sent |
| `core/src/features/plays/plays.ts` | none for the hold. A `Play` and a `Round` record the inputs as they were sent. A replay asks the same state and masks the same inputs. The file gains `plus`, for [New Game+](#new-game) |
| `core/src/features/rollback/` | none. `now` is still the inputs as sent, so `ring.resolve`, `ring.correction` and `session.confirm` read what they read today. A predicted input is masked like any other, from the state it is simulated on |
| `rooms/src/protocol.ts` | none. Nothing new crosses the wire beyond step 14a's `commands` |
| `shell/src/features/pause-holders/` | none. `pauseHolderNames` gains no name. `menu` still holds the ticks, so Pause pauses a talk and a sequence |

The hold is decided in core, from the state. In an online match the inputs a player sent before a talk began are
still on their way under the input delay, and every peer empties them on the same tick.

## Core design

Every new function is deterministic and safe in Node. Names are fixed here.

### Facts the features keep

The game keeps one `RuleMemory`, as step 10a's rules ask. These names in it become the framework's.

| Fact | Kind | Written by |
|---|---|---|
| `talk.<file>.<card>.seen` | flag | the talker, the first time a card opens |
| `sequence.<id>.done` | flag | the sequencer, when a run ends, skipped or not |
| `found.<file>.<id>` | flag | `findThing`, the `journal.find` rule action |
| `tip.<file>.<id>` | flag | `showTip`, the `tips.show` rule action |
| `difficulty` | quality, a whole number | `setDifficulty`, the `difficulty.set` command |

A save keeps them because it keeps the memory. A rule tests any of them with a `flag` or a `quality` condition.

Two pieces of state are not facts, because the memory holds numbers and yes-or-no values only. The game keeps each
in `state.game`, at a place of its own choosing, as it keeps `Brains`.

| State | Holds | Made by |
|---|---|---|
| `Talks` | the open talk of each player, and the log | `createTalks()` |
| `Sequences` | each running sequence and the step it is on | `createSequences()` |

Two registered conditions read them from a rule, with no fact to keep in step.

| Condition | True while |
|---|---|
| `{ "type": "custom", "name": "talk.open" }` | the event's player has a talk open |
| `{ "type": "custom", "name": "sequences.running" }` | a sequence holds the event's player |

### One new call on the rule manager

A line's `then` and a step's `run` are lists of rule actions. The manager runs a list today only as part of a
fired rule. It gains one method, and the rule schema exports the action's shape it already has.

```ts
// packages/core/src/features/rules/manager.ts
/** Runs rule actions now, in their `order`, as a fired rule's `then` does. Nothing is written to `fired`. */
run(memory: RuleMemory, actions: readonly RuleAction[], options: RuleOptions<Subject> & { player?: number }): void

// packages/core/src/features/rules/schema.ts
export const ruleAction = action // the union `ruleSchema` already uses for `then`
```

A `custom` action in such a list must be registered, and its values are checked against its shape, exactly as in
a rule. The event's trigger is `talk` for a line or a choice, and `sequence` for a step.

### The feedback list

In `packages/core/src/features/haptics/feedback.ts`. `Feedback` gains two lines. Neither is part of the state.

```ts
export type Feedback =
  // ...as today
  | { type: 'line'; speaker: string; words: string; at: number; ticks: number }
  | { type: 'tip'; id: string; words: string; action?: string; at: number; player?: number }
```

`line` is a line spoken outside the talk box, which the shell shows as a subtitle for its `ticks`. `tip` is a tip
to show. `speaker` and `words` are message names, and `speaker` is empty for a line nobody is named for. The list
keeps the newest 64 lines between two reads, as today.

### Talks

`packages/core/src/features/talk/`.

```ts
/** One choice as the shell draws it: its words, a message name, and whether its conditions pass now. */
export type TalkChoice = { words: string; open: boolean }
/** The talk one player is in. `speaker` and `words` are message names, so the shell draws it with no file. */
export type OpenTalk = {
  file: string
  card: string
  line: number
  speaker: string
  words: string
  choices?: TalkChoice[]
}
/** One line of the log, as message names: who said it, the words, and `true` for a choice the player took. */
export type TalkLogLine = [speaker: string, words: string, chosen?: true]
/** Keep this in `state.game`. `open` is by player id. */
export type Talks = { open: Record<string, OpenTalk>; log: TalkLogLine[] }
export const createTalks = (): Talks => ({ open: {}, log: [] })
/** The most lines the log keeps. An older line leaves as a new one arrives. */
export const talkLogMost = 300
/** How long a spoken line lasts when it names no time: 3 s. */
export const spokenTicks = 180

export type Who<Subject> = { player?: number; subject?: Subject }

export function createTalker<Subject = undefined>(
  manager: RuleManager<Subject>,
  files: readonly DialogueFile[],
): {
  /** Opens the most specific card about `about` whose conditions pass. False when none passes, or the player is in a talk. */
  start(state: Ticking, talks: Talks, memory: RuleMemory, about: string, who?: Who<Subject>): boolean
  /** Opens one card by its file and id, whatever its conditions. False when the player is in a talk. */
  open(state: Ticking, talks: Talks, memory: RuleMemory, file: string, card: string, who?: Who<Subject>): boolean
  /** The next line, the card `goto` names, or the end. False on a line with choices, and with no talk open. */
  next(state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>): boolean
  /** Takes the choice at `index`. False when there is none there, or its conditions do not pass now. */
  choose(state: Ticking, talks: Talks, memory: RuleMemory, index: number, who?: Who<Subject>): boolean
  /** A line spoken outside the box: one `line` on the feedback list and one line in the log. It holds nobody. */
  say(state: Ticking, talks: Talks, line: { speaker?: string; words: string; ticks?: number }): void
  /** Once a tick for each player: checks the open line's choices again, then opens an `auto` card that is due. */
  update(state: Ticking, talks: Talks, memory: RuleMemory, who?: Who<Subject>): void
  /** Ends the player's talk at once. */
  close(talks: Talks, player?: number): void
  /** Registers the five rule actions and the `talk.open` condition. `read` finds the game's `Talks`. */
  registerActions(read: (event: RuleEvent<Subject>) => Talks): void
}
export type Talker<Subject = undefined> = ReturnType<typeof createTalker<Subject>>

/** True while `player` has a talk open. A game's `holds` asks it. */
export const talkHolds = (talks: Talks, player: number): boolean => Object.hasOwn(talks.open, player)
/** What is wrong across the dialogue files, one plain sentence each. */
export function talkProblems(files: readonly DialogueFile[]): string[]
```

`player` is 0 when not given. `createTalker` runs `talkProblems` once and throws the first sentence.

**Which card.** `start` looks at every card whose `about` is the thing named, in every listed file. A card passes
when all of its `when` conditions pass, read with `manager.test`. Of those that pass, the one with the most
conditions wins, then the higher `priority`, then the earlier file, then the earlier card. This is the order
`addRules` already gives rules, so "the most specific wins" means one thing in the framework.

**Showing a line.** The talker does four things in a fixed order: it writes the line into `open[player]`, adds
`[speaker, words]` to the log, runs the line's `then` with `manager.run`, then reads each choice's `when` and
writes its `open`. The first time a card opens it also sets `talk.<file>.<card>.seen`.

**Next.** On a line with no choices, `next` shows the next line. After a card's last line it opens the card its
`goto` names, or with no `goto` it ends the talk.

**A choice.** `choose` adds `['', words, true]` to the log, runs the choice's `then`, and goes to the card its
`goto` names. With no `goto` it goes on as `next` does. A choice whose conditions do not pass stays in the list with
`open: false`. The shell draws it dimmed, and `choose` refuses it.

**A storylet.** This is decision 5. A card with `"opens": "auto"` and no `about` opens by itself. Each tick `update`
looks at the auto cards the player has not seen, takes the most specific that passes, in the order above, and
opens it when that player has no talk open. It opens once, because opening sets its `seen` flag. A storylet is the
same card, the same box and the same log.

**The log.** This is decision 4. `log` keeps the newest 300 lines, for every player of the save together. Each is
two or three short strings, so a full log is about 10 KB in a save, and a rollback copies no more than that each
tick. It keeps message names, so the Journal reads each line in the language chosen now, and a card that was
rewritten or moved changes no line already said.

**The two feedback lines are not the box.** The shell draws the talk box from `open`, which is state, so a save, a
replay and an online peer show the same box. `say` is for a line outside the box: a call from across the room, a
guide's voice, a cutscene's line.

### Sequences

`packages/core/src/features/sequences/`. The feature is named `sequences`. `director` is the music's, in
`packages/core/src/features/audio/director.ts`.

```ts
/** A running step's own plain data: a wait's last tick, or what a named step keeps. */
export type StepData = Record<string, number | boolean | string>
/** One running sequence. `at` is the step it is on. `own` has one entry, or one for each branch of a `together`. */
export type SequenceRun = { file: string; player?: number; at: number; own: StepData[] }
/** Keep this in `state.game`. */
export type Sequences = { runs: SequenceRun[] }
export const createSequences = (): Sequences => ({ runs: [] })

export type StepEvent<Subject = undefined> = { tick: number; memory: RuleMemory; player?: number; subject?: Subject }
export type StepRun<Subject> = (
  event: StepEvent<Subject>,
  params: Record<string, unknown>,
  own: StepData,
) => 'running' | 'done'
/** What a `move` step needs for its actor, as a brain's `walk-to` reads it. */
export type Walker = { map: PathMap; blockers: Blockers; walk: Walk; position2D: Vector2D; speed: number }
type Reader<Subject> = (player?: number) => { memory: RuleMemory; subject?: Subject }

export function createSequencer<Subject = undefined>(
  manager: RuleManager<Subject>,
  files: readonly SequenceFile[],
  parts?: {
    /** For `say`: the game's talker and where its `Talks` are. */
    talker?: Talker<Subject>
    talks?(event: StepEvent<Subject>): Talks
    /** For `move`: the named actor's walker. */
    walker?(who: string, event: StepEvent<Subject>): Walker | undefined
  },
): {
  /** A named step, for `call`. `finish` brings the game to the step's end at once, for a skip. */
  registerStep(
    name: string,
    run: StepRun<Subject>,
    params?: ZodType | Record<string, ZodType>,
    options?: { finish?(event: StepEvent<Subject>, params: Record<string, unknown>, own: StepData): void },
  ): void
  /** Starts a sequence for `who.player`, or for everyone with no player. False while it would hold someone held. */
  start(state: Ticking, sequences: Sequences, id: string, who?: Who<Subject>): boolean
  /** Once a tick: runs each run's step, and moves it on when the step is done. */
  update(state: Ticking, sequences: Sequences, read: Reader<Subject>): void
  /** Finishes every step left of the `skippable` run that holds `player`. False when there is none. */
  skip(state: Ticking, sequences: Sequences, read: Reader<Subject>, player?: number): boolean
  /** Registers the two rule actions and the `sequences.running` condition. */
  registerActions(read: (event: RuleEvent<Subject>) => Sequences): void
}
/** True while a run names `player`, or names nobody. A game's `holds` asks it. */
export function sequenceHolds(sequences: Sequences, player: number): boolean
/** What is wrong across the sequence files, one plain sentence each. */
export function sequenceProblems(
  files: readonly SequenceFile[],
  about: { dialogue?: readonly DialogueFile[]; paths?: readonly PathsFile[]; items?: readonly string[] },
): string[]
/** Step names that belong to the framework. `camera.` is step 20's. */
export const reservedStepPrefixes = ['camera.'] as const
/** The framework's own named steps and their values' shapes. Empty in this step. Step 20 fills it. */
export const frameworkStepParams: Record<string, ZodType> = {}
```

`registerStep` itself refuses a name under a reserved step prefix that `frameworkStepParams` does not have. The
rule manager makes no such check for an action today: `automata check` does, from `reservedActionPrefixes`. The
sequencer does its own because a named step is registered in code, where `automata check` does not look.

**The eight step types.** This is decision 7. The schema's set is closed.

| Step | Runs | Done when | Finished by a skip as |
|---|---|---|---|
| `move` | walks the actor `who` to the place `to` on the file's `paths`, with `requestRoute` and `followRoute2D` | the actor is at the place | the actor is put at the place, and its walk is cleared |
| `say` with `words` | `talker.say` once | its `ticks` have passed, `spokenTicks` when it names none | the line is in the log, and no time passes |
| `say` with `card` | `talker.open` for the run's player | that talk has ended | not allowed in a `skippable` sequence |
| `wait` | nothing | its `ticks` have passed | over |
| `waitFor` | `manager.test` on its `when` each tick | the conditions pass, or its `ticks` have passed | over |
| `give` | the registered action `items.give`, through `manager.run` | at once | the same |
| `run` | its `then`, through `manager.run` | at once | the same |
| `call` | the registered step `name` each tick, with its `params` and its `own` data | it answers `'done'` | its `finish`, or nothing when it has none |
| `together` | each of its 2 to 4 steps at once | all of them are done | each one finished |

The table has nine rows because `say` has two forms. A `together` holds leaf steps and never another `together`.

`give` runs step 14a's `items.give`, so it obeys an item's stack as a rule does and needs no import of `items`.
`run` is the step that changes facts. `call` is how "a step can call a named game function", and it is the one
door step 20 uses.

**A run.** `start` adds a run at step 0. Each tick `update` goes through the runs in the order they started. It
runs the step at `at`. When that step is done it clears `own`, moves `at` on by one, and runs the next step on the
same tick if that one is done at once, so a `run` and a `give` take no tick. After the last step it removes the
run and sets `sequence.<id>.done`. Everything a run needs to go on is `file`, `player`, `at` and `own`, which are
plain data in the state. A save in the middle resumes at the same step, and a replay reaches the same run on the
same tick.

**Who is held.** This is decision 3. A run started for a player holds that player. A run started for nobody holds
everyone. `start` refuses a run that would hold a player another run already holds. A talk opened by a `say`
belongs to the run's player, or to player 0 for a run that holds everyone.

**Skip.** This is decision 8. `skip` goes through the steps left, in order, and finishes each as the table says.
It then removes the run and sets its `done` flag. The state it leaves has the facts, the items, the log and the
actors' places of the same sequence played to its end with no input. Only the tick differs. A sequence with a
`say` that opens a card cannot be `skippable`, because a choice cannot be finished for the player.
`automata check` says so. No part of the shell sends `sequences.skip` in this step.

### The Journal's found things

`packages/core/src/features/journal/`. Goals, the talk log and tips already have their facts. This feature adds
the fourth thing the Journal shows.

```ts
/** Marks a thing found. True the first time, when it also writes one notice. `id` is in `file.things`. */
export function findThing(file: FoundFile, memory: RuleMemory, id: string, player?: number): boolean
/** The things found so far, in the file's order. */
export function foundThings(file: FoundFile, memory: RuleMemory): FoundThing[]
/** How many are found, and how many there are. */
export function foundCount(file: FoundFile, memory: RuleMemory): { found: number; total: number }
export function registerJournalActions<Subject>(manager: RuleManager<Subject>, files: readonly FoundFile[]): void
```

The first find writes `notice('foundNotice', { icon, fills: { name }, player })`, step 14a's notice, as an earned
achievement does. A second find changes nothing and writes nothing.

The Goals tab needs nothing new in core. It reads `goalStatus` for each goal of the file its tab names.

### Tips

`packages/core/src/features/tips/`. The name is `tips`. The words under a loading screen are the page file's
`loadingTips`, a different thing.

```ts
/** Shows a tip once for each save. True the first time, when it sets the flag and writes one `tip` line. */
export function showTip(
  file: TipsFile,
  memory: RuleMemory,
  id: string,
  about: { tick: number; player?: number },
): boolean
/** The tips seen so far, in the file's order. */
export function seenTips(file: TipsFile, memory: RuleMemory): Tip[]
export function registerTipActions<Subject>(manager: RuleManager<Subject>, files: readonly TipsFile[]): void
export function tipProblems(files: readonly TipsFile[], about: { actions: readonly string[] }): string[]
```

A tip is fired from a rule, which is what row 14-tips asks: the first time the player is near a thing, a rule with
`"repeat": "once"` runs `tips.show`. The flag, not the rule, is what makes it once for each save, so two rules may
name one tip.

### Difficulty

`packages/core/src/features/difficulty/`. This is decision 9.

```ts
/** The level now, by its id. The file's `default` until one is set. */
export function difficultyOf(file: DifficultyFile, memory: RuleMemory): string
/** Sets the level. False, with nothing changed, when the file has no such level. */
export function setDifficulty(file: DifficultyFile, memory: RuleMemory, level: string): boolean
export function registerDifficultyActions<Subject>(manager: RuleManager<Subject>, file: DifficultyFile): void
```

The file lists its levels from the easiest. The quality `difficulty` is a level's place counted from the default:
0 for the default, 1 for the next harder, -1 for the next easier. A memory that never had it reads 0, which is
the default, so a game needs no line in `init` and a save from before the feature plays at the default. A rule
asks `{ "type": "quality", "name": "difficulty", "is": ">", "value": 0 }` for "harder than the default". What a
level changes is the game's to decide.

It is in the state because a setting never reaches a tick. A replay and an online peer must see the same level on
the same tick, so the change is a command.

### New Game+

This is decision 13. In `packages/core/src/features/game/game.ts` and `packages/core/src/features/saves/`.

```ts
export type Start = {
  // ...as today
  /** Set for a New Game+: `cycle` is 1 for the first, and `kept` is what `Game.plus` returned. */
  plus?: { cycle: number; kept: unknown }
}
export type Game<GameState> = {
  // ...as today
  /** What a finished game hands to a New Game+: the items, skills and stats that are kept. `init` gets it. */
  plus?(state: State<GameState>): unknown
}
```

`plus` is apart from `carry`. `carry` is what one episode hands to the next inside a run. `plus` is what a whole
finished run hands to the next run. A game in episodes uses both, and inside a New Game+ run `carry` works as it
does today. What "harder" means is the game's: its `init` reads `start.plus.cycle`.

The save's file gains two optional fields. `format` stays 1, since a save without them reads as before.

| Field | Holds | Written |
|---|---|---|
| `plus` | `{ cycle, kept }`, the start the run began with | with every save of a New Game+ run |
| `finished` | `true` | with the Autosave written when a game that has `plus` is won at its last episode, or with no episodes |

`createSaves`' `write` takes both in its `about`, `aboutOf` gives them back, and `list()` and `playable()` rows
gain `plus` (the cycle) and `finished`. `kept` is moved forward across the game's versions like `carried`:
`addVersionStep(gameId, 'plus', from, step)`, with `'plus'` a fourth `Part`.

A `Play` does not hold its `Start`. It copies the fields it needs, as it copies `episode` and `carried`. So
`Play` gains `plus?: Start['plus']`, in `packages/core/src/features/plays/plays.ts`: `playOf` copies `start.plus`
with `structuredClone`, and `replayPlay` puts it back on the `Start` it begins from. A play with no `plus` replays
as before, so `format` stays 1.

### Rule actions

| Action | How it is known | Values | A player may send it |
|---|---|---|---|
| `talk.start` | `custom`, registered by the talker's `registerActions` | `about` | no |
| `talk.open` | the same | `file`, `card` | no |
| `talk.say` | the same | `words`, `speaker` (optional), `ticks` (optional) | no |
| `talk.next` | the same | none | yes |
| `talk.choose` | the same | `index` | yes |
| `sequences.start` | the sequencer's `registerActions` | `id` | no |
| `sequences.skip` | the same | none | yes |
| `journal.find` | `registerJournalActions` | `found`, `id` | no |
| `tips.show` | `registerTipActions` | `tips`, `id` | no |
| `difficulty.set` | `registerDifficultyActions` | `level` | yes |

Each shape joins `frameworkActionParams`. `reservedActionPrefixes` gains `talk.`, `sequences.`, `journal.`,
`tips.` and `difficulty.`. `automata check` then treats them as it treats step 14's and step 14a's actions.

Only what a player could do by hand is marked `player: true`, as in step 14a. `talk.next` and `talk.choose` act
on the sender's own talk and on no other. `sequences.skip` skips only a `skippable` run that holds the sender.
`difficulty.set` sets one whole number from the file's own list. `talk.start`, `journal.find` and `tips.show` are
not marked, so no input can open a card, find a note or burn a tip.

A talk starts as one of step 14-t2's actions on a thing, through a rule the game writes.

```json
{
  "id": "talk-to-the-ferryman",
  "trigger": "use",
  "when": [{ "type": "flag", "name": "near.ferryman", "value": true }],
  "then": [{ "type": "custom", "name": "talk.start", "params": { "about": "ferryman" } }],
  "repeat": "always"
}
```

### Content kinds

Five kinds join `coreKinds`. Each is a `strictObject` with `format: 1`, `id` and `kind`, listed under `content` in
`automata.json` and replaceable live like any content file. A game may build the same data in code and hand it to
`createTalker`, `createSequencer` and the other functions above. Every `words`, `speaker`, `name`, `label` and
`says` is a message name, and every `icon` is an asset's id. Every `when` is a list of rule conditions and every
`then` a list of rule actions, in the shapes `rules` files use.

```json
{
  "format": 1,
  "id": "ferry",
  "kind": "dialogue",
  "cards": [
    {
      "id": "hello",
      "about": "ferryman",
      "lines": [
        { "speaker": "speakerFerryman", "words": "ferryHello" },
        {
          "speaker": "speakerFerryman",
          "words": "ferryAsk",
          "choices": [
            {
              "words": "ferryPay",
              "when": [{ "type": "item", "name": "coin", "atLeast": 2 }],
              "then": [
                { "type": "removeItem", "name": "coin", "count": 2 },
                { "type": "setFlag", "name": "ferry.paid", "value": true }
              ],
              "goto": "paid"
            },
            { "words": "ferryLater" }
          ]
        }
      ]
    },
    {
      "id": "paid",
      "lines": [
        {
          "speaker": "speakerFerryman",
          "words": "ferryThanks",
          "then": [{ "type": "custom", "name": "sequences.start", "params": { "id": "board-the-ferry" } }]
        }
      ]
    },
    {
      "id": "hello-again",
      "about": "ferryman",
      "when": [{ "type": "flag", "name": "ferry.paid", "value": true }],
      "lines": [{ "speaker": "speakerFerryman", "words": "ferryReady" }]
    },
    {
      "id": "fog",
      "opens": "auto",
      "when": [{ "type": "flag", "name": "at.dock", "value": true }],
      "lines": [{ "words": "fogRollsIn" }]
    }
  ]
}
```

```ts
const choice = z.strictObject({ words: name, when: z.array(condition).optional(), then, goto: id.optional() })
const line = z.strictObject({
  speaker: name.optional(),
  words: name,
  then,
  choices: z.array(choice).min(2).max(4).optional(),
})
const card = z.strictObject({
  id,
  about: id.optional(),
  opens: z.literal('auto').optional(),
  when: z.array(condition).optional(),
  priority: z.number().optional(),
  lines: z.array(line).min(1),
  goto: id.optional(),
})
export const dialogueSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('dialogue'),
  cards: z.array(card).min(1),
})
```

`then` is `z.array(ruleAction).optional()`. A card names `about`, or `opens`, or neither. One with neither is
reached only by a `goto` or by `talk.open`.

```json
{
  "format": 1,
  "id": "board-the-ferry",
  "kind": "sequence",
  "skippable": true,
  "paths": "dock-paths",
  "steps": [
    { "type": "move", "who": "ferryman", "to": "boat" },
    { "type": "wait", "ticks": 60 },
    { "type": "say", "speaker": "speakerFerryman", "words": "ferryAllAboard", "ticks": 150 },
    { "type": "waitFor", "when": [{ "type": "flag", "name": "at.boat", "value": true }], "ticks": 600 },
    {
      "type": "together",
      "steps": [
        { "type": "move", "who": "ferryman", "to": "helm" },
        { "type": "call", "name": "ring-the-bell", "params": { "times": 2 } }
      ]
    },
    { "type": "give", "item": "ticket", "count": 1 },
    { "type": "run", "then": [{ "type": "setFlag", "name": "ferry.boarded", "value": true }] }
  ]
}
```

```ts
const step = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('move'), who: id, to: id }),
  z.strictObject({
    type: z.literal('say'),
    speaker: name.optional(),
    words: name.optional(),
    ticks: z.int().positive().optional(),
    talk: id.optional(),
    card: id.optional(),
  }),
  z.strictObject({ type: z.literal('wait'), ticks: z.int().positive() }),
  z.strictObject({ type: z.literal('waitFor'), when: z.array(condition).min(1), ticks: z.int().positive().optional() }),
  z.strictObject({ type: z.literal('give'), item: name, count: z.int().positive().optional() }),
  z.strictObject({ type: z.literal('run'), then: z.array(ruleAction).min(1) }),
  z.strictObject({ type: z.literal('call'), name, params: z.record(z.string(), z.unknown()).optional() }),
])
const together = z.strictObject({ type: z.literal('together'), steps: z.array(step).min(2).max(4) })
export const sequenceSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('sequence'),
  skippable: z.literal(true).optional(),
  paths: id.optional(),
  steps: z.array(z.union([step, together])).min(1),
})
```

A `say` names exactly one of `words` and `card`. With `card` it also names `talk`, the dialogue file's id.

```json
{
  "format": 1,
  "id": "found",
  "kind": "found",
  "groups": [
    { "id": "notes", "label": "foundNotes" },
    { "id": "shells", "label": "foundShells" }
  ],
  "counts": true,
  "things": [
    { "id": "ferry-log", "group": "notes", "name": "foundFerryLog", "says": "foundFerryLogSays", "icon": "note" },
    { "id": "blue-shell", "group": "shells", "name": "foundBlueShell", "icon": "shell" }
  ]
}
```

```json
{
  "format": 1,
  "id": "tips",
  "kind": "tips",
  "tips": [
    { "id": "talk", "words": "tipTalk", "action": "use" },
    { "id": "journal", "words": "tipJournal", "action": "select" },
    { "id": "rest", "words": "tipRest" }
  ]
}
```

A tip's words may hold the gap `{button}`, as in "Press {button} to talk". The shell draws the action's live
button there.

```json
{
  "format": 1,
  "id": "difficulty",
  "kind": "difficulty",
  "default": "steady",
  "levels": [
    { "id": "gentle", "name": "difficultyGentle", "says": "difficultyGentleSays" },
    { "id": "steady", "name": "difficultySteady", "says": "difficultySteadySays" },
    { "id": "hard", "name": "difficultyHard", "says": "difficultyHardSays" }
  ]
}
```

The names `dialogue`, `sequence`, `found`, `tips` and `difficulty` become the framework's, so a game may no longer
give its own kind one of them. The Examples were searched before this spec was written and no file there uses any
of the five.

### What automata check says

Each problem is one plain sentence with its file, its line and a fix, as every content problem is today. The
checks made when one file is read are in its schema, which is every check a `found` and a `difficulty` file has.
The checks across files are functions three features export (`talkProblems`, `sequenceProblems` and
`tipProblems`). `automata check` calls them, and each feature's own start (`createTalker`, `createSequencer` and
`registerTipActions`) runs its own once and throws the first sentence. Whether a message exists is checked by
`automata check`, which reads the game's messages.

| Kind | Problem, as it is said | Fix, as it is said |
|---|---|---|
| `dialogue` | The card "paid" is in this file twice. | Give each card its own id. |
| `dialogue` | "goto" names the card "payed", which this file does not have. | Use the id of a card in this file. Did you mean "paid"? |
| `dialogue` | The card "hello" has both "about" and "opens". | Keep one. A card opens by Use on a thing, or by itself. |
| `dialogue` | The line has 1 choice. | Give it 2 to 4 choices, or take "choices" out and let Next go on. |
| `dialogue` | A choice has no words. | Give the choice a "words" message. |
| `dialogue` | The message "ferryHelo" is not in the game's messages. | Add it to messages/en.json, or use a message that is there. |
| `dialogue` | The speaker "speakerFerrymann" is not in the game's messages. | Add the speaker's name to messages/en.json. |
| `dialogue` | The cards "haggle" and "refuse" lead only to each other, so this talk can never end. | Take "goto" off one of them, or give one a choice with no "goto". |
| `sequence` | The step moves "ferryman" to "bote", which the paths file "dock-paths" does not have. | Use a place of "dock-paths". Did you mean "boat"? |
| `sequence` | A "move" step needs the file to name its paths. | Add "paths" with the id of a paths file. |
| `sequence` | The step gives "tikcet", which no items file has. | Use an item's id. Did you mean "ticket"? |
| `sequence` | The step says the card "thanks" of "ferry", which that file does not have. | Use the id of a card in "ferry". |
| `sequence` | The step says both "words" and "card". | Keep one: "words" for a spoken line, "card" for a talk in the box. |
| `sequence` | A "together" is inside a "together". | Put the inner steps in the outer one, or start a second sequence with "run". |
| `sequence` | The step calls "camera.pan". Steps that start with "camera." are the framework's, and it has none by that name. | Use a step the game registers, under a name of its own. |
| `sequence` | This sequence is "skippable" and opens a talk, which cannot be skipped for the player. | Take "skippable" out, or say the line with "words". |
| `found` | The thing "blue-shell" is in the group "shels", which this file does not list. | Use one of its groups. Did you mean "shells"? |
| `tips` | The tip "talk" names the action "ues", which the controls file does not have. | Use an action's id. Did you mean "use"? |
| `tips` | The tip's words have no {button}, but it names an action. | Put {button} where the button belongs, or take "action" out. |
| `difficulty` | A difficulty file needs at least 2 levels. | List 2 or more, from the easiest. |
| `difficulty` | "default" names the level "normal", which this file does not have. | Use one of its levels. Did you mean "steady"? |
| `select` | The Journal tab names no inner tab. | Give it one of "goals", "found", "talk" and "tips". |
| `select` | The Journal tab names the found file "notes", which automata.json does not list. | List it under "content", or name a file that is listed. |
| `flow` | "plus" shows the new-game-plus screen but does not say where "new-game-plus" goes. | Add "new-game-plus" to its "on", with the state that plays. |

A rule's `custom` action under one of the five new prefixes has its values checked against its shape, and then
each id must exist: a card's `about` in some dialogue file, a `file` and a `card`, a sequence, a found file and a
thing in it, a tips file and a tip in it, and a difficulty level. A `custom` name with a reserved prefix that is
not in the table is a problem that names the nearest real action, as today. The two new rows for `select` and the
one for `flow` are in the shell's own checks, `selectProblems` and `flowProblems`.

### Deterministic replay rules

Step 14's six rules and step 14a's four hold for every function above. Six are added.

1. `holds` reads the state and the player's number. It never reads an input, so a peer, a replay and a rollback
   correction hold the same players on the same tick.
2. The hold is read once, as the tick begins. A change to it inside a tick takes effect on the next.
3. Core never reads a line's words. A spoken line lasts its `ticks`, the same in every language.
4. A card is picked by counts and by order: its conditions, its `priority`, its file's place and its own. No
   random pick exists. A game that wants one sets a fact from `state.seed` and tests it.
5. A run's steps advance in the order the runs started, and a `together`'s branches in the order written.
6. The log, the open talk and every run are plain data in the state. The subtitle on the screen, the tip on the
   screen, the voice and the Journal's open tab are the shell's and change no tick.

Each feature has a test that records a play with `recordPlay`, replays it with `replayPlay` and expects `same`. A
second test saves in the middle, loads and expects the same end hash. A third runs the feature's commands through
a rollback session with late inputs and expects the confirmed hash of a session that had no late inputs.

## Shell design

Behaviour is fixed here. How each piece looks is fixed by the mockups below.

### The game port

Step 14a's `GamePort`, on `host.game`, gains five members. The talk box, the tip, the settings rows and
`Shell.svelte` read them.

```ts
export type GamePort = {
  // ...step 14a's members
  /** True while the game itself holds every player on this page: a talk or a sequence (`Game.holds`). */
  held: ReadableAtom<boolean>
  /** The talk the box draws: the open talk of the first player on this page who has one. */
  talk: ReadableAtom<{ player: number; talk: OpenTalk } | null>
  /** True once for each fresh press of a game action by a player on this page, read from the inputs as sent. */
  pressed(action: string, player?: number): boolean
  /** True when the game has `plus` and the newest save that reads is finished. The rule `can-plus` reads it. */
  canPlus: ReadableAtom<boolean>
  /** The page's difficulty file, the level that shows now and a pick. Not there when the page names no file. */
  difficulty?: { file: DifficultyFile; level: ReadableAtom<string>; pick(level: string): void }
}
```

`wireGame` makes the first three. `story-start` makes the last two, and `start.ts` hands them to `wireGame`,
which puts them on the port as they are.

Step 14a's `wireGame`, in `game-port`, does three more things.

6. **The hold and the talk.** Each drawn frame it asks the game's `holds` for each player on this page and reads
   the game's `Talks` at the page file's `talks` path. It sets `held` and `talk` only when they change. In a
   replay it reads the state the replay shows.
7. **No game screen under a hold.** `show` answers false while `held` is true. A `select` press and the wheel do
   nothing then. Pause still opens.
8. **Presses.** `pressed` answers from the watch `commandFeed` already keeps for `select` and `wheel`. The watch
   gains `use`, and the action of the tip that shows. It reads the inputs as the player sent them, before core
   empties a held player's.

Its third thing, the game's keys, gains one clause: `session.reader?.inPlay` is true only while the view is
`play`, no game screen is open and no talk box shows. The reader goes on reading the keys while a talk box shows,
so `pressed` still answers. `inPlay` decides only whether a bound key is taken from the page.

While `held` is true the on-screen game controls, the action hints and the Select button are not drawn, since
none of them would do anything. The pause button stays. Each HUD piece keeps following its own rule in step 14a's
clean screen.

**What the settings rows show by.** `screens/Screen.svelte` adds two facts to the `now` its rows show by:
`canPlus`, from the port's store, and `difficulty`, true when the port has that member. `shows.ts` reads both. A
button with `"when": "can-plus"` shows while `canPlus` is true, and a list `"from": "difficulty"` draws only when
`difficulty` is true.

### File formats

In `formats.ts` and step 14a's `game-formats`. Every addition is optional, so every game's files stay valid.

- `page`: `talks`, a path into the state for the game's `Talks`, `game.talks` when not given.
- `page`: `difficulty`, the id of the game's `difficulty` file. With none, no difficulty row shows.
- `settingNames` gains `subtitles`, `subtitleSize`, `subtitleBackground` and `narrateGame`. `stepCounts` gains
  `subtitleSize` and `subtitleBackground`, 3 levels each.
- `screen` list row: `from` gains `subtitles`, a sample line in the size and background chosen, and `difficulty`,
  the levels to pick from.
- `screen` button: `when` gains `can-plus`.
- `flow`: the screen name `new-game-plus` is the shell's, as `next-episode` is.
- `select`, in `game-formats`: the tab union gains the type below, as step 14a said it would.
- Step 14a's `stayTicks` gains `tip: 480`.

```ts
z.strictObject({
  type: z.literal('journal'),
  id,
  label: word.optional(),
  goals: id.optional(),
  found: id.optional(),
  talk: z.literal(true).optional(),
  tips: id.optional(),
})
```

```json
{ "type": "journal", "id": "journal", "goals": "town-goals", "found": "found", "talk": true, "tips": "tips" }
```

A game turns off an inner tab by leaving its key out, and the whole Journal by listing no `journal` tab. The
inner tabs always stand in the order Goals, Found, Talk, Tips.

### Keys, pad and touch while a talk is open

Step 14a made one rule for the keys: they are the game's only while play shows and no game screen is open. A talk
with choices needs the arrows and the d-pad to move the focus, exactly as a game screen does. The rule gains one
clause, in the two places step 14a wrote it.

```ts
// Shell.svelte
const { open, talk, held } = host.game
/** True while keys and the pad are the game's: play shows, and no game screen or talk box is open over it. */
const gameKeys = $derived($view.kind === 'play' && $open === null && $talk === null)

// navigate.ts
const gameKeys = (): boolean => playing && options.game.open.get() === null && options.game.talk.get() === null
```

Both are changes to a line step 14a adds, so neither file gains a line for them. `navigation-options` types
`talk` beside `open`. Every place step 14a moved onto `gameKeys` then treats a talk box as it treats a game
screen: the arrows and the d-pad move the focus, a held direction repeats, a pad's main button presses the focused
button, and `navigate.ts` hands the right stick to `padScroll`. Step 14a's `back` already pauses when no game
screen is open, and its `padPress` still pauses on Start.

The talk box is not a game screen. It holds no pause holder, `host.game.open` stays `null`, and the ticks keep
stepping. It only borrows the focus.

**Where the box is drawn.** `Shell.svelte` mounts `PlayOverlays` outside the part that changes with the view, so
it is in the page on the pause screen and under a dialog too. The one line that mounts it is changed in place, and
no line is added. It hands on the view, as today, and `under`, true while a dialog or the turn-sideways prompt is
open. `PlayOverlays` hands both to the new part `story-overlays`, which decides what is in the page.

| Piece | Play, nothing over it | A replay, nothing over it | A screen, a question, or under a modal |
|---|---|---|---|
| the talk box | drawn, with its buttons | drawn with no button, no focus and no `use` asked | not in the page |
| the tip | drawn | not in the page | not in the page |
| a spoken line | drawn | drawn | not in the page. None runs out, since the tick stands still |
| a cue's caption | as today | as today | as today |

Pause is a screen, so pausing takes the box out of the page and Resume puts it back.

**The focus.** The box gives its outer element the class `view`, the name the shell's focus movers read. When the
box comes into the page, and each time its line changes, it moves the focus to Next, or to the first choice, with
`focus({ preventScroll: true })`, as `focusDrawnScreen` does for a newly drawn screen. A choice that is not open
has no `disabled` attribute, so it takes the focus as the others do. When the box leaves the page its button
gives the focus up.

**One press, one command.** A talk command comes from two places: a click on a button (a tap, a mouse click,
Enter, Space, or a pad's main button through `padPress`), and the game's own `use` action, which the box asks for
with `host.game.pressed('use', player)` each frame it shows, so that the key that opened the talk also moves it
on, after a remap as well. One key is often both: Space, Enter or a pad's A bound to `use`. Space clicks a button
when the key comes up, several frames after `use` went down. The box keeps two rules so that such a press sends
one command.

- A click that sends a command throws away a `use` press that is waiting, and the box does not ask for `use`
  again until `use` has been up.
- A `use` press that sends a command makes the box pass over a click made by a key or a pad, which is a click
  whose `detail` is 0, until the frame after `use` is up. A tap and a mouse click always count.

The press that opened a talk never presses Next: the box asks `pressed` once as it comes into the page and throws
the answer away.

Each press becomes a command: `host.game.command('talk.next', undefined, player)` or
`host.game.command('talk.choose', { index }, player)`. Nothing in the shell changes the talk.

**Pause.** Escape, the browser's Back, a pad's B and Start pause, as in play. Resume comes back to the same line.

**The right stick.** `padScroll` scrolls the element `.view .items`. Its condition is changed in place, on the
line step 14a changes, so that it also runs while `$talk` is not `null`. The box gives the class `items` to the
element that scrolls, which is the words and not the list of choices. Where the choices sit two to a row, in a
short box, their list is `items pairs`, the menus' own class, so Left and Right move to the button beside.

**`Shell.svelte` gains no line.** `talk` and `held` are read on the line step 14a adds for `open`. The markup draws
`TouchControls` and `ActionHints` only when no game screen is open and `$held` is false, on the line step 14a
changes for the first half. The mount of `PlayOverlays` and `padScroll`'s condition are changed in place.

### Reading aloud

This is decision 10. New part `speech`, below `access`.

```ts
// packages/shell/src/features/speech/speech.ts
/** Says words out loud. The browser's own voice by default. A test hands in its own. */
export type Speaker = { say(words: string, language: string, done?: () => void): void; stop(): void }
export function browserSpeaker(): Speaker | undefined
export type SpeechKind = 'menu' | 'talk' | 'game'
export function createSpeech(
  speaker: Speaker | undefined,
  language: () => string,
): {
  say(words: string, kind: SpeechKind): void
  /** Stops the line being said and forgets the ones waiting. */
  stop(): void
}
```

`Speaker` and `browserSpeaker` move here from `access/narrate.ts`. Today the browser's voice cancels the line
before on every new one, so a notice would cut a spoken line in the middle of a word. `createSpeech` is one queue
with three rules.

| Kind | What it is | When it arrives |
|---|---|---|
| `menu` | a part taking the focus, a screen's title | it stops the line being said, forgets the lines waiting and is said at once |
| `talk` | a line in the talk box, a spoken line | it forgets every `talk` line waiting, stops a `talk` line being said, and waits for a `game` line to end |
| `game` | a notice, a tip, a sign, the goal line, a cue | it waits its turn. At most 3 lines wait, and a fourth pushes out the oldest `game` line waiting |

Two switches decide what reaches the queue.

- **Read menus out loud** (`narrate`, as today): the `menu` kind, the shell's own notices and the resume count.
- **Read game text out loud** (`narrateGame`, new): the `talk` and `game` kinds.

A part that shows game text says it on the bus, `events.emit('say', { words, kind })`, and never touches the
voice. `access` hears `say` and hands it to the queue when `narrateGame` is on. The parts that step 14 and step
14a build with a live region for a screen reader keep it.

**A row that cannot be pressed.** `access/narrate.ts` reads a row note with the part that has the focus. It
gains one rule, about 2 lines: a part with `aria-disabled="true"` and no row note is read with the word
`choiceClosed` after its own. A choice that is not open is then read as its words and "Not available". A
difficulty row in an online match has a row note, which is read as today.

A game's cues are read aloud today under `narrate`. They become `game` lines under `narrateGame`. So nobody loses
them, a device that has never stored `narrateGame` starts it at what its `narrate` holds. Help seeing turns both
on.

### Subtitles

This is decision 11. New part `subtitles`. It draws two things in one look: a line spoken outside the talk box,
from the `line` feedback, and a game's cue captions, which leave `access` with `Captions.svelte`.

| Setting | Values | Starts at |
|---|---|---|
| `subtitles` | on, off | on |
| `subtitleSize` | Small, Normal, Big, on top of the text size chosen | Normal |
| `subtitleBackground` | None, Dim, Solid | Dim |

- A spoken line reads "Ferryman: All aboard." The speaker's name is in words, never a colour alone. A line with
  no speaker shows its words alone.
- A line stays for its `ticks`, counted on the tick that is drawn (`host.drawnTick`), as step 14's sign and fade
  are. It holds still on pause and runs slower at a lower Game speed. A line whose time is up, or that a rewind
  left ahead of the tick, is dropped, and a new round, a win and a loss clear the list, as `PlayOverlays` does
  for the sign. A cue's caption stays 240 ticks, where today it
  stays 4 s by the clock and runs on through a pause.
- At most 2 spoken lines show, the newer under the older, and at most 3 captions, as today.
- A cue's caption takes the same size and background, so the two never look different. It keeps its arrow for
  the side it came from. It still follows its own switch, "Show sounds as words".
- Core hands out a game's cues once: `takeCues` empties its list. `access` stays the one caller, once a frame, as
  today. For each cue it plays the tone, says the words, and when the switch is on emits the bus event `cue` with
  the words and the side. `subtitles` hears `cue` and keeps the captions. `access` no longer keeps the list, the
  `setTimeout` or `Captions.svelte`, and `host.access.captions` goes.
- `subtitles` ends a line and a caption by the drawn tick alone. It has no timer.
- A line shown in the talk box is not repeated as a subtitle.
- With More or Most contrast, None draws as Dim, so the words always pass the contrast rule.
- The row `"from": "subtitles"` draws one sample line under the three rows, in the size and background chosen.
- Help hearing turns `subtitles` on, with `captions`.

### The talk box

New part `dialogue-box`. The name keeps it apart from `parts/Dialog.svelte`, the shell's question modal.

- **What it draws.** `host.game.talk`: the speaker's name, the line's words, and either one Next button or the
  line's choices. It reads no content file, since the state holds the message names.
- **Next.** One button with the live face of the `use` action, from `faceOf`, so it follows the device and a
  remap. On touch the whole box is the button.
- **Choices.** 2 to 4 rows, each a 44 px target at least. A choice whose `open` is false is dimmed and carries
  `aria-disabled="true"`. It still takes the focus and is read as its words and "Not available", by the rule in
  [Reading aloud](#reading-aloud), and pressing it sends nothing.
- **A long line.** The box grows to half of the safe box at most, or in the short frames to what two lines of
  words and the choices two to a row need. Past that its words scroll with the shell's scroll bar, by a finger,
  the wheel and the right stick, and the button or the choices stay in sight under them.
- **Reading aloud.** A new line emits `say` with the kind `talk`, as "Ferryman: …". Each choice is read as it
  takes the focus, by the menus' narrator.
- **Local multiplayer.** The box draws one talk at a time, the lowest-numbered player's first, with that player's
  chip. A second player's talk stays open in the state and shows when the first has ended.
- **A replay.** The box is drawn with no button and takes no focus, and it does not ask for `use`, since the
  round's own inputs move it on.
- **Online.** Only a talk of a player on this page is drawn. The other players walk on behind it.

### The tip prompt

This is decision 14. New part `tip-prompt`.

- It shows one `tip` line at a time. Others wait in a list of 8 at most, and a ninth is dropped, since its flag is
  set and the Journal has it.
- It never stops play and holds nothing. A tip that arrives while `held` is true waits for the hold to end.
- It is in the page only while play shows with nothing over it. On the pause screen it is not drawn, and its time
  does not run, since the tick stands still.
- Where the words have `{button}` it draws the action's live face: a pad's picture, a key's cap, or on touch the
  word on that on-screen button.
- It leaves when `host.game.pressed(action, player)` answers true, or after 480 ticks, 8 s, which is its
  overlay's `for` in the show rule. A tip with no action leaves after its time.
- It is said once as it shows, with the kind `game`, as "Tip: Press E to talk", the button named in words.
- A replay shows none, as it shows no notices. `round`'s `drain` passes a `line` on and drops a `tip`.
- A tip with a `player` shows on that player's page only.

### The Journal

The `journal` tab of step 14a's Select menu. Its frame, new part `journal`, draws the inner tabs with step 14a's
`tab-strip`, which sits below every game screen part for this reason. Each inner tab is a part of its own.

- **`journal-goals`.** It reads `goalStatus` for each goal of the `goals` file. "To do now" lists the open goals,
  those that are not optional first, and an optional one says "Optional" in words. "Done" lists the done goals. A
  goal closed by another branch says "No longer open". A locked goal is not listed, so the Journal gives nothing
  away. Each state is marked by more than colour.
- **`journal-found`.** The things found, under each group's heading, each with its icon and name. Choosing one
  opens a card with its words. A thing not found is not listed. With `"counts": true` each heading says how many
  are found of how many there are.
- **`journal-talk`.** The log from the oldest line to the newest, opened at the bottom. A line reads
  "Ferryman: …", and a choice the player took reads "You: …". Each is in the language chosen now. A log that
  holds 300 lines starts with one line that says earlier lines are not kept.
- **`journal-tips`.** The tips seen, in the file's order, each with its live button drawn where `{button}` is.
- **Nothing yet.** Each tab has its own line for when it is empty.
- **Small phones.** This is decision 15. The inner tabs are four icons at every width, and the open tab shows
  its word. On a phone and on a computer they are one strip. In a short box (640 by 212 and 640 by 183) they sit
  two to a row, beside one compact 44 px row with position dots. No width draws a drop-down. A Journal with a tab turned
  off shows three icons.
- **Keys and pad.** The inner strip is a row of buttons. Left and right move along it and a press opens a tab.
  The shoulder buttons and the `[` and `]` keys keep stepping Select's own tabs.
- **Back.** With a found thing's card open, Back closes the card. Otherwise it is Select's own Back.

This asks one thing of `tab-strip`: a value `words`, which is `'all'` when not given and `'open'` for the
Journal, where only the open tab shows its word.

### Accessibility extras

**(a) Difficulty.** New part `difficulty-row`, drawn by the list row `"from": "difficulty"`.

- It lists the file's levels as a group of radio rows, each with its name and its one line of words.
- Choosing a level calls the port's `pick`. It stores the level in the setting `difficulty` and, in a running
  local game, sends one `difficulty.set`, as the first player on this page. From the pause screen the game is
  held, so step 14a's port runs the command at once and the row shows the new level.
- On a new game, `story-start` sends one `difficulty.set` with the remembered level, as the first player on
  this page, when the level is not the file's default. The command is in the round, so a replay plays at the same
  level. `wireStory` wraps `session.newGame` once, before the navigator takes the session. That one call is what
  the three ways into a new local game reach: a game whose `start` is `play`, the event `new-game`, and a couch
  game's `start`. A load, the next episode, a retry and an online match do not go through it.
- A loaded save keeps its own level. The row then shows the save's, read with `difficultyOf`, and the remembered
  pick is left as it was.
- In an online match every row is dimmed and carries `aria-disabled="true"`. Each still takes the focus. The
  note, "Cannot be changed in an online match", is drawn once under the rows with step 14's `RowNote`, from
  `row-notes`. The rows and the note share one `.item`, so the narrator reads the note with each row, as it reads
  a switch's note today. The match plays at the file's default.

**(b) Hold or toggle for each action.** This is decision 12. Core already latches an action for a player whose
`Bindings.tap` lists it, on touch, keys, a pad and the mouse. Only the touch layout editor can set one action
today. Each row of `ControlRows.svelte` whose action has `canTap` gains a switch, "Tap instead of hold", read
aloud with the action's name. A stick has none.

- The switch calls a new `host.setTap(action, on, player)`, over a new pure `setTapFor` in `remap/remap.ts`.
- The rows already know whose they are: `ControlRows.svelte` reads `host.local?.selected`. A switch is on when
  `$settings.bindings[$selected ?? 0]?.tap.includes(row.id)`, and a press calls
  `host.setTap(row.id, on, $selected ?? 0)`. In couch play each player then sets their own.
- The all-at-once switch and the Help with buttons preset stay. They turn every action's switch on or off.
- `PlayerControls.svelte` draws `ControlRows` and is not touched.

**(c) Game text read aloud.** One switch row, "Read game text out loud", under Accessibility. See
[Reading aloud](#reading-aloud).

**(d) Subtitles.** Three rows and a sample line under Accessibility. See [Subtitles](#subtitles).

### New Game+ in the shell

- **`episode-run`.** A new part below `play`. The bookkeeping for which episode is played and what was carried
  leaves `play/session.ts` for it, with no change a player can see, and the New Game+ start joins it there. It
  takes `firstOpen` from `preload`, where the session takes it today.

```ts
// packages/shell/src/features/episode-run/run.ts
export function createEpisodeRun(episodes: { file: Episodes; edition: Edition } | undefined): {
  /** Adds the episode, what was carried and the New Game+ start to a `Start`. */
  into(start: Start): Start
  /** What a save keeps of the run. */
  about(): { episode?: string; carried?: unknown; plus?: NonNullable<Start['plus']> }
  /** A new game: the first open episode, nothing carried, no New Game+. */
  restart(): void
  /** The run a loaded save was in. */
  load(about: { episode?: string; carried?: unknown; plus?: NonNullable<Start['plus']> }): void
  nextOpen(): Episode | undefined
  /** Moves to the next episode with what the won one carried. */
  next(carried: unknown): void
  /** Starts over at the first episode, one cycle on, with what the finished run kept. */
  plus(kept: unknown): void
  /** True when no episode comes after this one, in any edition. */
  last(): boolean
}
```

- **A finished run.** On the step that wins a game that has `plus`, with `last()` true, the session calls its own
  `write('auto')` with `finished: true`. It does not go through `retry.save`, which asks `canAutosave`, and that
  answers false once the state has an outcome. The retry point is left alone. Continue on a finished save comes
  back to the win. A game with no `plus` writes no such save, so its Continue is as it is today.
- **`can-plus`.** True when the game has `plus` and the newest save that reads is `finished`. The session
  answers it, `story-start` keeps it in the port's `canPlus`, and `shows` reads it from `Screen.svelte`'s `now`.
- **The start.** The event `new-game-plus` is the shell's on a state that plays. `startNext` takes the state
  just won when there is one. After a page was loaded again there is none: it then reads the newest finished save
  with `saves.read` and hands that save's `about` to the run's `load` first, so the cycle counted on is the
  save's. Either way it calls `game.plus`, then the run's `plus(kept)`, starts a new game one cycle on, and
  writes the Autosave at once, as the next episode does. A finished save of cycle 1 therefore starts cycle 2.
- **`navigate`.** Its two lines for `next-episode` each take `new-game-plus` as well, through one session call
  for both, `session.canStart(event, screen)` and `session.startNext(event)`. `navigate` gains no line.
- **The offer.** New part `plus-offer`. `plusOfferScreen(can)` makes the screen `new-game-plus` as
  `nextEpisodeScreen` makes its own: a title, one line of words, the main button "New Game+" when `can`, and Main
  menu. A game puts it after its credits, on the credits' `done` and `back`. Nothing changes in `credits`.
- **The main menu.** A game adds a button with `"does": "new-game-plus"` and `"when": "can-plus"`.
- **The card.** A save of a New Game+ run says so on its card, in words, before its details: "New Game+" for the
  first and "New Game+ 2" from the second. `SaveRow` gains `plus`.

```json
"credits": { "screen": "credits", "on": { "done": "plus", "back": "plus" } },
"plus": { "screen": "new-game-plus", "on": { "new-game-plus": "play", "main-menu": "menu" } }
```

### Settings

`Settings` gains five values. A stored value that does not fit is dropped, as any setting is.

| Setting | Type | A first visit has |
|---|---|---|
| `subtitles` | yes or no | yes |
| `subtitleSize` | 0, 1 or 2 | 1 |
| `subtitleBackground` | 0, 1 or 2 | 1 |
| `narrateGame` | yes or no | what `narrate` holds |
| `difficulty` | a level's id, or empty | empty, which is the file's default |

### The parts that draw

- **`speech`**: the voice and its queue. See [Reading aloud](#reading-aloud).
- **`access-rows`**: the Accessibility presets' rows and the palettes' rows, taken out of `screens/List.svelte`
  with no change a player can see, so `screens` has room for three new mounts.
- **`subtitles`**: spoken lines and cue captions, and the sample line. See [Subtitles](#subtitles).
- **`story-overlays`**: one component that `play-overlays` mounts. It mounts `Subtitles`, `DialogueBox` and
  `TipPrompt` and decides which is in the page, by the table in
  [Keys, pad and touch while a talk is open](#keys-pad-and-touch-while-a-talk-is-open). It exists so that
  `play-overlays` gains one mount and not three with their rules.
- **`difficulty-row`**: the levels to pick from. See [Accessibility extras](#accessibility-extras).
- **`journal-goals`**, **`journal-found`**, **`journal-talk`**, **`journal-tips`** and **`journal`**: see
  [The Journal](#the-journal).
- **`dialogue-box`**: see [The talk box](#the-talk-box).
- **`tip-prompt`**: see [The tip prompt](#the-tip-prompt).
- **`plus-offer`**: the screen the shell makes after the credits.
- **`episode-run`** and **`story-start`**: no drawing. The first is the run's bookkeeping. The second is one
  function, `wireStory(parts)`, that `start.ts` calls before it makes the navigator. It wraps `session.newGame`
  to send the remembered difficulty, answers the navigator's `madeScreen` for `new-game-plus`, and makes the
  port's `canPlus` and `difficulty`.
- **`play-overlays`** mounts `StoryOverlays` where it mounts `Captions` today. It no longer imports `access`.
- **`banner-hints`** and **`strip`**: the controls strip under an example says Next, or Choose on a line with
  choices, while the talk box shows. `hintsFor` gains a place for it. That place is made from stores in
  `strip/strip.ts`, the only file that sees them, so `strip` hands `host.game.talk` to `placeOf` (about 3
  lines).

### Words

Thirty-six new shell message keys, in `en`, `es`, `ja`, `ko`, `pt` and `zh`. The English is fixed here. The other
five are written with the unit that uses them and checked by the existing fit tests.

| Key | English | Used by |
|---|---|---|
| `talkNext` | Next | the talk box's button |
| `choiceClosed` | Not available | a choice that is not open, read aloud |
| `speakerSays` | {speaker}: {words} | a subtitle, the Talk tab, a line read aloud |
| `youSaid` | You: {words} | the Talk tab, for a choice the player took |
| `subtitles` | Subtitles | Accessibility |
| `subtitleSize` | Subtitle size | Accessibility |
| `subtitleBackground` | Subtitle background | Accessibility |
| `subtitleBackgroundNone` | None | a level of Subtitle background |
| `subtitleBackgroundDim` | Dim | a level of Subtitle background |
| `subtitleBackgroundSolid` | Solid | a level of Subtitle background |
| `subtitleSample` | This is how a subtitle looks. | the sample line |
| `subtitleSampleSpeaker` | Guide | the sample line's speaker |
| `narrateGame` | Read game text out loud | Accessibility |
| `journal` | Journal | the Select tab |
| `journalGoals` | Goals | inner tab |
| `journalFound` | Found | inner tab |
| `journalTalk` | Talk | inner tab |
| `journalTips` | Tips | inner tab |
| `goalsNow` | To do now | Goals |
| `goalsDone` | Done | Goals |
| `goalOptional` | Optional | Goals |
| `goalClosed` | No longer open | Goals |
| `goalsNone` | No goals yet | Goals, when empty |
| `foundNone` | Nothing found yet | Found, when empty |
| `foundNotice` | Found: {name} | the notice `findThing` writes |
| `talkNone` | Nobody has spoken yet | Talk, when empty |
| `talkEarlier` | Earlier lines are not kept | Talk, at the top of a full log |
| `tipsNone` | No tips yet | Tips, when empty |
| `tipSays` | Tip: {words} | a tip, read aloud |
| `difficulty` | Difficulty | the settings row's heading |
| `difficultyOnline` | Cannot be changed in an online match | the row's note |
| `holdTapAction` | {action}: tap instead of hold | a Controls row's switch, read aloud |
| `newGamePlus` | New Game+ | the offer's button, the main menu's button, a save card |
| `newGamePlusCount` | New Game+ {count} | a save card, from the second cycle |
| `plusOfferTitle` | You finished the game | the offer |
| `plusOfferSays` | Start again and keep what you earned. | the offer |

No key is in `packages/shell/messages/en.json` at 03c0f706, which has 354 keys and step 14's thirteen among
them, or in step 14a's forty-three. A script compared the lists before this spec was committed. Seven existing
keys are used again:
`sizeSmall`, `sizeNormal` and `sizeBig` name the subtitle sizes, `countOf` says how many things are found,
`holdTap` is the word on each row's switch, and `hintNext` and `hintChoose` are the controls strip's two hints.
The Journal has no drop-down, and step 14a's `sections` key is gone.
An example's own words (a speaker's name, a line, a tip, a level's name) live in that example's `messages/`.

## What step 20 adds

Step 20 builds on this step and changes none of its shapes.

| Row | What it needs | What is here for it |
|---|---|---|
| 20-t, camera steps | "this happens, then that" with the camera of steps 17 to 19 | a cutscene is a `sequence` file. A camera step is a registered step, `{ "type": "call", "name": "camera.pan", … }`. Step 20 registers its steps under the reserved prefix `camera.` with `registerStep`, each with a `finish`. The schema, `format` and the saved run do not change |
| 20-t, spoken lines | a cutscene's lines use 14-talk's dialogue | `say` with `words` is the cutscene's line. It goes to the log and to `subtitles`. `say` with `card` opens the talk box for a choice |
| 20-q, skip | a full hold skips, and play comes back in the same state | `skippable`, `skip` and the `sequences.skip` command exist and are tested here. Every step type has a finish, and a named step brings its own. Step 20 adds only what the player sees |
| 20-q, the ring | the ring fills while a button is held | `hint-look/Ring.svelte` and `hint-hold` exist. Step 20 draws the ring with them and sends `sequences.skip` when it is full |
| 20-q, "Skip?" for a tap | with an action set to tap, one press asks | decision 12's one list for each player is what the question reads |
| 20-q, pause | a cutscene can be paused | `menu` holds the ticks, and a sequence advances on ticks. Pause pauses a cutscene with no code of its own |
| 20-q, subtitles | spoken lines show as subtitles that name the speaker | `subtitles`, with its size and background, already draws every `line` |

Until step 20, `automata check` refuses a `call` to a name under `camera.`, since the framework has none yet.
Step 20 adds its names to the table that check reads and removes nothing.

## What the approved mockups changed

The owner approved the step 14b mockups on 2026-12-19, at rev 5: 26 boards over the thirteen surfaces, drawn to
agree a direction and not checked pixel by pixel, under the owner's rule of the same day. The design review
passed all thirteen. Where a sentence above disagrees with this section, this section holds. Small edge cases
are build notes: each is fixed once in code and has a test, criteria C88 to C106, with no further mockup round.

### Where each piece lives

Core keeps only its own primitives. The owner chose one package for the game pieces,
`@automataframework/extensions`, which a game lists in `automata.json` and imports. The seams are in the
[extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md#the-extensions-package).

| Piece | Package | Folder |
|---|---|---|
| the control hold (`Game.holds`, `setInputs`' second value, `seen` and `masked`), `Game.plus`, `Start.plus`, `Play.plus`, the save's two fields, the rule manager's `run`, the `line` and `tip` feedback lines | core | as this spec says |
| `rule-parameters` | core | merged by Y-0. Its table of shapes leaves with the extensions spec's EX-1, and `actionCatalog` takes its place |
| `talk`, `sequences`, `journal`, `tips`, `difficulty` | extensions | `src/features/<name>/`, with the subpaths `/talk`, `/sequences`, `/journal`, `/tips` and `/difficulty` |
| `speech`, `access-rows`, `episode-run` | shell | merged by Y-0 |
| `subtitles`, `story-overlays`, `plus-offer`, `story-start` and each Controls row's switch | shell | `src/features/<name>/` |
| `dialogue-box` | extensions, `/ui/talk` | `src/features/ui-dialogue-box/` |
| `journal`, `journal-goals`, `journal-found`, `journal-talk`, `journal-tips` | extensions, `/ui/journal` | `src/features/ui-journal/` and one folder for each inner tab |
| `tip-prompt` | extensions, `/ui/tips` | `src/features/ui-tip-prompt/` |
| `difficulty-row` | extensions, `/ui/difficulty` | `src/features/ui-difficulty-row/` |

`Game.holds` and `Game.plus` stay in core because a game with no extension can use both, and because `step`,
the saves and a recording read them. `talkHolds` and `sequenceHolds` are the extensions' own functions, which a
game names in its `holds`. Subtitles stay in the shell: a `line` and a cue are core's, and a game with no talk
can speak a line. Each `ui-` folder keeps the budget its part has in the [Shell](#shell) table. Each of the
five features is one `Extension` with its kinds, its actions, its prefixes and its checks, and
[What automata check says](#what-automata-check-says) is answered through `Extension.check`. `sequences` needs
`talk` and `paths` listed. `journal`'s Goals tab needs `goals`.

The talk box, the tip and the subtitles are overlays of the show rule, with `on` alone: a talk's line, a `tip`
and a `line`. None is on the screen at rest, and none counts toward `uncoveredView2D()`. The tip's 8 s is its
overlay's `for`, so `hud-show` gains no row for it.

### The owner's three calls

1. **The title on a computer stays "Select".** The wide strip already names every tab with a word. On a phone
   the icons have no words, so the title names the open tab, such as "Journal".
2. **"Change colour" is a row of its own.** In couch play it is a 44 px row directly under the open player's
   heading, clear of the key boxes, at every size. Its swatch shows the player's mark shape as well as the
   colour, so it reads in every palette. The heading stays one target that opens and closes.
3. **The 1280 by 720 subtitle board keeps its touch pads.** It is the board that proves a subtitle clears the
   pads. Boards with keys are the tip and example boards.

### What carries over from step 14a's approved mockups

- Icon tabs at every width. The Select tabs sit along the bottom on a phone. The Journal's four inner tabs are
  icons, with the word on the open one. Decision 15 is settled as treatment A, and the second drop-down is gone.
- Select and Pause as one joined control in short boxes, 89 by 44 px, 8 px from the top and the right.
- 8 px of side padding, with 5 px above and below in a chip and a tip, and 3 px in a notice.
- Short-box pads 8 px apart and 6 px from every edge, at step 14a's places.
- Compact 44 px rows, with position dots where one row of several shows. In a short box the Journal's inner
  tabs sit two to a row beside one compact row with dots.
- Lists end on whole rows with a scroll bar and chevrons. No fade and no sliver. Most contrast never lowers a
  contrast. The Controls list has no bottom fade.

### Rules the review settled

- **The speaker's name.** At 360 px of width the name is inline, as "Barquero:", at any length and at every text
  size. From 480 px it may stand as a heading above the line.
- **Where a subtitle sits.** Bottom centre. It moves up over the play area only when the pads leave no clear
  place at the bottom. The rule is tested in the 640 by 212 box.
- **A tip shows alone** means one tip at a time. A notice, such as "Found: Ferry log", may show with it.
- **During a talk** only the talk box and Pause show. The stick, the buttons and Select step away. A choice that
  is not open is dashed and says "Not available". In a short box the line and Next share one row.
- **The tip sits at the top**, in the first clear place beside the HUD.
- **Goals.** Each state has its own mark: a ring, a dashed ring with "Optional", a tick, and a dashed row for
  "No longer open". None relies on colour.
- **The talk log.** Oldest first, opened at its end, whole lines only. The player's own choices carry a reply
  arrow and "You:".
- **A marked save card** says "New Game+ 2" in bold before the details. In a short box it drops the picture and
  sets two lines.
- **The example pages** are drawn at 640 by 360 with the game's box at 640 by 212, the page's own short size.
  There is no 640 by 183 page.

### Build notes

Each is fixed in code and tested once.

- **Spanish, Bigger text, 640 by 183.** A subtitle or a tip may find no clear place beside the pads. It then
  drops the oldest line, steps its size down one level, and then waits.
- **A talk with choices in a short box** takes the full height. HUD chips it would cover are not drawn while it
  shows, and Pause stays.
- **The phone's bottom tab bar.** Six 44 px tabs need 296 px with their gaps. It fits at 360 px. Under 320 px
  the gaps shrink before any tab does.
- **The joined Select and Pause control.** The top-left chip row stops 8 px short of it at Bigger text.
- **Dark notices at 3 px above and below.** Their words keep 4.5:1, and their white rim is 1.5 px at More and
  at Most contrast.
- **The save card at 183 px with Bigger text** shows one card at a time. The subtitle sample at 183 px scrolls
  with its row.
- **Not in the 26 boards, so covered by tests.** The "Read game text out loud" row, and Click or Tap to try on
  the example pages, each have a browser test. A touch frame says "Tap".
- **The 6 px edge rule on the 640 by 183 subtitle and cue board**, where the Y pad and the A pad's dashed ring
  sit close to Pause.
- **Talk box cases.** Two choices, a line long enough to scroll, and the second player's chip in couch play.
- **Empty and reflowed tabs.** The Goals tab and the Talk tab each have their own line when empty. A Journal
  with one inner tab turned off reflows its strip to three icons.
- **Words.** The Spanish in the mockups is a draft for fit only. All six languages need a native read.

## Line budgets

Counted at `main` 03c0f706 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is split,
never raised, and this step raises none. Each unit counts again before it starts. Every "about" number is an
estimate.

A new core feature is added to the layer list in `packages/core/tests/architecture.test.ts` and to `coreParts` in
`scripts/check-line-budgets.ts`, in the same pull request. A new shell feature is added to the layer list in
`packages/shell/tests/architecture.test.ts` and to one part in `packages/shell/tests/parts.ts`, in the same pull
request. The architecture tests fail until both agree.

**After the extensions spec and Y-0.** The tables below were written before the owner chose the extensions
package and before Y-0 merged. They still give each part's budget and what it imports, and no budget is raised
by the move. [Where each piece lives](#where-each-piece-lives) says which package each part is built in. At
`main` 4887a744, `bun scripts/check-line-budgets.ts` counts the four parts Y-0 split: `core/rule-parameters` 65
of 150, `shell/access-rows` 53 of 80, `shell/episode-run` 84 of 100 and `shell/speech` 16 of 100. It counts
`core/rules` at 363 of 450, `shell/screens` at 560 of 600 and `shell/play` at 314 of 350, each with the room
this spec planned. `talk`, `journal`, `tips`, `difficulty` and `sequences` are rows of `extensionParts` at the
budgets below, and are not added to core's layer list or to `coreParts`. A shell part that draws one feature's
screen is a `ui-` folder in the package, at the same budget, and is not added to the shell's layer list.

Two kinds of name are in the lists below that are not in the real lists at 03c0f706.

| Mark | Means |
|---|---|
| `+` | new in this step |
| `~` | planned by step 14a's spec, and not built |

The layer order was checked by a script with the rule in `tests/lib/layers.ts`: a feature imports only features
before it in the list, which is `layers.indexOf(to) < layers.indexOf(from)`. The script read the two lists in this
section and the two real lists at 03c0f706. It found that each list here, with every marked name taken out, is the
real one, that the `~` names stand in the order step 14a's spec gives them, and that every import named in this
section's tables goes down, with the imports step 14a's spec plans.

### Core

The whole layer list after this step.

```text
maths, timers, state-machine, context, content, world, game, upgrade, input, episodes, saves, plays, audio,
haptics, popups, hints, cues, reach, +rule-parameters, rules, ~commands, life, levels, goals, ~items, ~skills,
~trade, ~stats, +talk, +journal, +tips, +difficulty, paths-schema, ~maps, paths, +sequences, brains, rollback
```

New core parts. Each is one feature folder of the same name, and one new line in `coreParts`.

| Part | Budget | Holds | About |
|---|---|---|---|
| `rule-parameters` | 150 | `parameters.ts`, moved out of `rules` as it is: the table of the framework's action shapes and the reserved prefixes | 28 now, about 82 after steps 14a and 14b |
| `talk` | 300 | the `dialogue` kind, the talker, the log, `talkHolds`, `talkProblems` | 230 |
| `journal` | 120 | the `found` kind, `findThing`, `foundThings`, `foundCount`, its action | 70 |
| `tips` | 100 | the `tips` kind, `showTip`, `seenTips`, `tipProblems`, its action | 60 |
| `difficulty` | 100 | the `difficulty` kind, `difficultyOf`, `setDifficulty`, its action | 50 |
| `sequences` | 300 | the `sequence` kind, the sequencer, the step table, `sequenceHolds`, `sequenceProblems` | 250 |

What each new core feature imports, and each existing one whose imports change.

| Feature | Imports |
|---|---|
| `rule-parameters` (new) | `content` |
| `talk` (new) | `rules`, `rule-parameters`, `haptics`, `timers`, `content` |
| `journal` (new) | `rules`, `rule-parameters`, `popups`, `content` |
| `tips` (new) | `rules`, `rule-parameters`, `haptics`, `content` |
| `difficulty` (new) | `rules`, `rule-parameters`, `content` |
| `sequences` (new) | `rules`, `rule-parameters`, `talk`, `paths-schema`, `paths`, `maths`, `timers`, `content` |
| `life`, `levels`, `goals`, `paths` | each imports `rule-parameters` where it imports `rules/parameters.ts` today |

`rule-parameters` sits just under `rules`, which does not import it: at 03c0f706 no file of `rules` reads
`parameters.ts`. `sequences` sits above `paths`, for a `move` step's route, and below `brains`, which it does not
need. `talk`, `journal`, `tips` and `difficulty` import nothing of step 14a, so each can be built before step
14a's items exist. `give` reaches `items.give` by its name, through the rule manager.

Existing core parts this step touches.

| Part | Now | Step 14b adds | Plan |
|---|---|---|---|
| `rest` | 2014 of 2100 | `Game.holds`, `setInputs`' second value, the mask and the five input calls on `seen` (about 30), `step` and `drawFrame` (about 8), `seen`, `seenBefore` and `masked` in the context (about 8) and in the memento (about 5), two feedback lines (about 8), `Start.plus` and `Game.plus` (about 8), `Play.plus` in `plays.ts` (about 4), exports and five lines of `coreKinds` (about 40) | waits for step 14a's K-0, which moves `audio` (409 lines) to a part of its own. `rest` is then 1605, about 1770 after step 14a and about 1881 after this step |
| `rules` | 355 of 450 | `run` on the manager (about 10) and the `ruleAction` export (1) | split first: Y-0 moves `parameters.ts` (28 lines) to `rule-parameters`. `rules` is then 327, and about 366 after both steps |
| `saves` | 549 of 600 | `plus` and `finished` in the file, in `write`, `aboutOf`, `list()` and `playable()`, and `'plus'` as a fourth `Part` (about 18) | stays, about 567 |
| `life`, `levels`, `goals`, `paths` | 115 of 250, 243 of 350, 128 of 200, 293 of 300 | one import path each (0) | stay as they are |
| `content`, `helpers`, `input`, `world`, `brains`, `rollback`, `paths-schema` | 779 of 800, 360 of 450, 674 of 750, 176 of 250, 245 of 400, 329 of 450, 96 of 150 | nothing | not touched. Each kind's schema is in its own feature, as `goals/schema.ts` is. `rollback` reads `now`, which a hold does not change |
| `tools` | 2178 of 3000 | the checks in [What automata check says](#what-automata-check-says) (about 160) | stays, about 2570 with step 14a's 231 |
| `rooms`, `2d` | 595 of 800, 1064 of 1200 | nothing | not touched. Nothing new crosses the wire |

### Shell

New shell parts, lowest first. Each is one feature folder of the same name.

| Part | Sits | Budget | Imports |
|---|---|---|---|
| `speech` | after `shows` (after step 14a's `hud-show`), before `access` | 100 | none |
| `access-rows` | after `resume-count` | 80 | `host`, `theme`, `player-chip` |
| `subtitles` | after `access-rows` | 150 | `host`, `theme` |
| `difficulty-row` | after `subtitles`, before `screens` | 80 | `host`, `theme`, `row-notes` |
| `journal-goals` | after step 14a's `crafting` | 100 | `host`, `theme`, `scroll-bar` |
| `journal-found` | after `journal-goals` | 150 | `host`, `theme`, `scroll-bar` |
| `journal-talk` | after `journal-found` | 120 | `host`, `theme`, `scroll-bar` |
| `journal-tips` | after `journal-talk` | 80 | `host`, `theme`, `hint-look`, `scroll-bar` |
| `journal` | after `journal-tips`, before step 14a's `select-menu` | 120 | `tab-strip`, `game-formats`, `journal-goals`, `journal-found`, `journal-talk`, `journal-tips`, `host`, `theme` |
| `dialogue-box` | after `select-menu` | 220 | `host`, `theme`, `hint-look`, `player-chip`, `scroll-bar` |
| `tip-prompt` | after `dialogue-box` | 120 | `host`, `theme`, `hint-look`, `hud-show` |
| `story-overlays` | after `tip-prompt`, before `play-overlays` | 60 | `subtitles`, `dialogue-box`, `tip-prompt`, `host` |
| `plus-offer` | after `next-episode`, before `speed` | 80 | `formats`, `flow` |
| `episode-run` | after `retry-point`, before `play` | 100 | `preload` |
| `story-start` | after `room-loader`, before `start` | 80 | `plus-offer`, `play`, `settings`, `host`, `formats` |

Four places follow from what must import what.

- `speech` sits below `access`, which hands every line to it, and imports nothing of the shell.
- `access-rows`, `subtitles` and `difficulty-row` sit just below `screens`, whose list draws all three.
  `row-notes`, which step 14's U-1 merged, is below them.
- The Journal's five parts sit between `crafting` and `select-menu`, which mounts the Journal. `tab-strip` is
  below them all, where step 14a's V-1 put it for this.
- `dialogue-box`, `tip-prompt` and `story-overlays` sit just below `play-overlays`, which mounts the last.
  `play-overlays` stays immediately below `root`.

The shell's whole layer list after this step.

```text
formats, ~game-formats, words, bus, ~pause-holders, online-port, online-play, settings, seats, player-chip, theme,
signal-colours, safe-box, ~edge-pointer, touch-arcs, touch-places, touch-drop, graphics, page, top-bar,
press-to-start, remap, device, rumble, sound, shows, ~hud-show, +speech, access, feel, level-fade, signpost,
touch-aside, scroll-bar, modals, progress, ~notices, parts, error, ~loading-art, loading, local-input,
room-session, host, frame-counter, startup, hud-count, clear-row, hud-bar, ~hit-marks, ~sound-marks, ~goal-line,
~goal-marks, ~minimap, ~select-button, hud, live, card-place, live-card, pad-pictures, banner-hints, hint-pages,
controls-banner, strip, hint-place, hint-hold, hint-list, hint-markers, hint-look, action-hints, letters,
languages, touch-controls, capture, controls-screen, player-controls, save-picture, saves-screen, fold, replay,
film, row-notes, slider, join, lobby, ~focus-moves, credits, resume-count, +access-rows, +subtitles,
+difficulty-row, screens, ~tab-strip, ~item-tile, ~item-wheel, ~inventory, ~equipment, ~skill-tree, ~stats-screen,
~map-screen, ~shop, ~crafting, +journal-goals, +journal-found, +journal-talk, +journal-tips, +journal,
~select-menu, +dialogue-box, +tip-prompt, +story-overlays, play-overlays, root, flow, next-episode, +plus-offer,
speed, round, preload, pointer, play-input, retry-point, +episode-run, play, ask-first, screen-focus,
navigation-options, room-navigation, navigate, ~game-port, debug-frame, debug-rows, debug, fit, watch, api,
downloads, make-host, load-files, room-loader, +story-start, start
```

Existing shell features that gain an import, and one that loses one. Each goes down the list above.

| Feature | Gains an import of |
|---|---|
| `access` | `speech` |
| `screens` | `access-rows`, `subtitles`, `difficulty-row` |
| `select-menu` (step 14a's) | `journal` |
| `play-overlays` | `story-overlays`. It no longer imports `access` |
| `play` | `episode-run` |
| `start` | `speech`, `story-start` |

Existing parts this step touches.

| Part | Now | Step 14b adds | Plan |
|---|---|---|---|
| `formats` | 362 of 450 | the page's `talks` and `difficulty`, four setting names and two step counts, two list sources, `can-plus`, the screen name `new-game-plus` (about 10) | stays, about 400 with step 14a's 28 |
| `base` | 262 of 300 | the bus events `say` and `cue` (about 6) | stays, about 271 |
| `settings` | 318 of 400 | five settings and what a first visit has (about 14) | stays, about 336 |
| `input` | 564 of 600 | `setTapFor` in `remap` (about 7) | stays, about 571 |
| `shows` | 93 of 100 | `canPlus` and `difficulty` in `Now`, and their two rules (about 5) | about 98. Counted first. If it would pass 100, the rules for what a game's own files turn on leave for a part of their own first |
| `access` | 410 of 450 | hears `say` and reads `narrateGame` (about 12), two presets' lines (2), the `cue` event (2), the rule for a row that cannot be pressed (2). `Speaker` and `browserSpeaker` leave for `speech` (about 25), and `Captions.svelte`, the captions' list and their timer leave for `subtitles` (about 30) | ends lower than it is, about 375 |
| `look` | 547 of 550 | nothing | not touched. Each new part keeps its classes in a `look.ts` of its own, as `screens` does |
| `row-notes` | 22 of 60 | nothing | not touched. `difficulty-row` draws its `RowNote` |
| `host` | 244 of 450 | five members of `GamePort` (about 14), `setTap` (2), `SaveRow.plus` (1). `access.captions` goes (1) | stays, about 286 with step 14a's 26 |
| `banner-hints` | 135 of 160 | a place for the talk box, with Next and Choose (about 6) | stays, about 145 |
| `strip` | 97 of 100 | hands `host.game.talk` to `placeOf` (about 3) | 100 of 100. Counted first. If it would pass 100, the store that makes the strip's place leaves `strip.ts` for a part of its own just below it first, and gains the talk there |
| `controls` | 304 of 400 | each row's switch in `ControlRows.svelte` (about 22) | stays, about 326 |
| `player-controls` | 160 of 160 | nothing | not touched. It draws `ControlRows` |
| `saves` | 296 of 350 | the card's New Game+ words (about 8) | stays, about 304 |
| `screens` | 597 of 600 | three mounts in `List.svelte` (about 9), two facts in `Screen.svelte`'s `now` (2) | split first: Y-0 moves the presets' and the palettes' rows to `access-rows` (about 37 lines). `screens` then ends at about 571 |
| `play-overlays` | 65 of 80 | mounts `StoryOverlays` where it mounts `Captions` (0), and hands on `under` (1) | about 74 with step 14a's 8. The three mounts and their rules are in `story-overlays` for this reason |
| `root` | 350 of 350 | nothing: `talk` and `held` are read on lines step 14a adds or changes, and the mount and `padScroll` are changed in place | no line added. Step 14a's K-0 first takes it to about 312 |
| `flow` | 272 of 300 | `flowProblems`' sentence for `new-game-plus` (about 8) | stays, about 280 |
| `round` | 141 of 150 | `drain` passes a `line` on and drops a `tip` (1) | stays, about 143 with step 14a's 1 |
| `play-input` | 22 of 80 | the watch gains `use` and a tip's action (about 6) | about 78 with step 14a's 50. Counted first. Step 14a's way out holds: if it would pass 80, the watch becomes a part of its own first |
| `play` | 350 of 350 | a finished run's save, `canStart` and `startNext` (about 22) | split first: Y-0 moves the episode's bookkeeping to `episode-run` (about 40 lines). `play` ends at about 334 with step 14a's 2. Until Y-0, `play` has no line free, so step 14a's K-0 takes the way out its spec names for `touched()` |
| `navigation-options` | 50 of 100 | `talk` beside `open` (1) | stays, about 54 |
| `navigate` | 447 of 450 | nothing: its two `next-episode` lines are changed in place | no line added. Step 14a's 4 would pass 450, which is step 14a's to settle with the way out its spec names. This step must add none |
| `facade` | 237 of 250 | `host.setTap` (2) | stays, about 241 with step 14a's 2. Step 14's U-5 made `downloads` a part of its own, which is what gives it room |
| `load-files` | 81 of 150 | nothing | not touched. `shellKinds` already comes from `game-formats` |
| `start` | 667 of 700 | makes the speech queue, calls `wireStory` and hands its two port members on (about 5) | stays, about 691 with step 14a's 19. The rest of the wiring is in `story-start` |
| `touch`, `hints`, `replay`, `online-play`, `online-port`, `credits`, `film` | 459 of 460, 238 of 250, 249 of 250, 300 of 300, 192 of 200, 114 of 150, 261 of 300 | nothing | not touched |

Parts step 14a's spec plans, which this step adds to once they exist.

| Part | Step 14a's budget | Step 14b adds |
|---|---|---|
| `game-formats` | 200 | the `journal` tab type and `selectProblems`' two sentences (about 16) |
| `hud-show` | 120, the extensions and HUD spec's | nothing. The tip's 8 s is its overlay's own `for` |
| `tab-strip` | 100 | `words`, for the Journal's strip (about 10) |
| `select-menu` | 200 | the Journal's mount (about 6) |
| `game-port` | 120 | `held`, `talk` and `pressed`, and the two members it is handed (about 24). Counted first. If it would pass 120, the reading of the hold and the talk is done in `story-start`, which sits above it |

## Mockups before any new UI

**Approved.** The owner approved rev 5 of these mockups on 2026-12-19, as 26 boards over the thirteen surfaces,
with step 14a's approved patterns carried over. The surfaces are ticked below. The cases the 26 boards do not
draw are build notes, each with a test, in
[What the approved mockups changed](#what-the-approved-mockups-changed).

The design lane named in `AGENTS.md` draws each surface at real device sizes and the owner approves it before its
unit starts: 360 by 640, 640 by 360 with the game's box at 640 by 212, the short frames 640 by 212 and 640 by
183, 810 by 1080, 1080 by 810 and 1280 by 720. Each is drawn touch first, then with keys and a gamepad where the
surface differs, in English and in the longest of the six languages, at the biggest text size, and beside a full
set of on-screen game buttons.

- [x] 1. The talk box: a line with its speaker, Next with its live button, 2 and 4 choices with one not
      available, a line long enough to scroll, and a second player's chip in couch play.
- [x] 2. Subtitles: one spoken line and two, a line with no speaker, and a cue's caption with its arrow in the
      same look.
- [x] 3. The subtitle settings: the three rows and the sample line, at each size and each background, and with
      More contrast.
- [x] 4. The Journal tab in Select: four icons at every width, with the word on the open one, as one strip and,
      in a short box, two to a row;
      and a Journal with one inner tab turned off.
- [x] 5. Goals: to do now, done, an optional goal, a goal no longer open, and no goals yet.
- [x] 6. Found: two groups with their counts, a thing's card, and nothing found yet.
- [x] 7. Talk: lines of two speakers, a choice the player took, the line at the top of a full log, and nobody
      has spoken yet.
- [x] 8. The Tips tab: tips seen, each with its live button, and no tips yet.
- [x] 9. The tip on the screen: with a key, with a pad's button, on touch, with no button, and beside the full
      on-screen buttons.
- [x] 10. The accessibility extras: the difficulty rows, the same rows dimmed in an online match with their
      note, the switch on each Controls row, the same in couch play with the player list, and the "Read game text
      out loud" row.
- [x] 11. New Game+: the offer after the credits, and the main menu with its button.
- [x] 12. A marked save card, "New Game+ 2", in the short box and at the biggest text size.
- [x] 13. The three example pages, each with the top bar, Click or Tap to try and the controls strip.

The mockups and their review settled the three points this spec left to them. The Journal's four tabs are a
flag, a gem, a speech bubble and a bulb. The tip sits at the top on every device. At 360 px the speaker's name is
inline before the line.

## The examples

Each lives in the Examples repository, is played by touch first and also by keys, mouse and gamepad, and ships
with a readme, a harness case, feature-map rows and a row in the `find-an-example` skill's index. Each page file
sets `topBar` with its `source`, `pressToStart` and `controlsBanner`. Each draws on the 2D stage the core examples
already use. Each has a Node test that records a play with its commands, replays it and expects the same hash, and
a second that saves in the middle and loads.

1. **Talk it over.** A ferryman at a dock. Use on him opens a talk, and his first line depends on whether the
   fare is paid. One choice pays two coins, changes a fact and leads to a new card. The other is not available
   without the coins and says so. A storylet opens by itself the first time the figure reaches the dock. Paying
   starts a sequence: he walks to the boat, waits, says a line outside the box and hands over a ticket. A save in
   the middle of the walk loads into the same step.
2. **Look back.** A small yard with three notes, a goal chain of three goals with one optional, and a neighbour
   to talk to. Select opens the Journal. Goals moves each goal from "To do now" to "Done". Found fills as notes
   are taken, with "2 of 3". Talk fills as the neighbour speaks. Two tips show once each, with the live button,
   and are read again in Tips.
3. **Play it your way.** A short run with a guide who speaks from off the screen. Subtitles name the guide, and
   the settings change their size and background as the sample shows. "Read game text out loud" speaks each
   line. Difficulty changes in the middle of the run and the hazards follow it. Run, a held action, becomes a
   toggle on a keyboard and on a gamepad. The win leads to the credits, then the New Game+ offer. The new run
   starts harder with the coins kept, and its save card says "New Game+".

No name above is an example in the Examples repository at this writing, in step 14's spec or in step 14a's. The
Site gets a preview row for each, in the order above.

## Units

Core and shell units that draw nothing new come first and do not wait for a mockup. Step 14b starts after step
14a's K-0, which gives it `PlayerInput.commands`, the `notice`, the game port and the `audio` split.

| Unit | Repo | Waits on | Output | Criteria |
|---|---|---|---|---|
| Y-0 | Framework: core, shell | step 14a's K-0 | four splits with no change a player can see: `rule-parameters`, `access-rows`, `episode-run` and `speech`. Merged on `main` in pull request #323 | C1 to C6, done |
| Y-1 | Framework: core, tools | Y-0 | the control hold (`Game.holds`, `setInputs`, `seen` and `masked` in the context and the memento, `step` and `drawFrame`); the rule manager's `run` and `ruleAction`; the `line` feedback; `talk`, the `dialogue` kind, its five actions, its condition and its checks | C7 to C19, C78, C79 |
| Y-2 | Framework: core, tools | Y-1, and step 14a's K-1 for `give` | `sequences`, the `sequence` kind, the step table, `registerStep`, skip, its two actions, its condition and its checks | C20 to C29 |
| Y-3 | Framework: core, shell, tools | Y-0 | `journal`, `tips` and `difficulty` with their kinds, actions and checks; the `tip` feedback; the `journal` tab type and `selectProblems`' sentences | C30 to C37 |
| Y-4 | Framework: core, shell, tools | Y-0 | `Game.plus`, `Start.plus`, `Play.plus` in `plays.ts`, the save's two fields and its version step; the session's finished save, `canStart` and `startNext`; `flowProblems`' sentence | C38 to C43, C80, C81 |
| M-14b | mockup, design lane | this spec | the thirteen surfaces above. Approved by the owner on 2026-12-19, rev 5 | done |
| W-1 | Framework: shell | Y-1, M-14b | the port's `held`, `talk` and `pressed`; the keys' clause; `dialogue-box` and `story-overlays`; `subtitles`, its three settings, the `cue` event and the captions' move; the speech queue, the `say` event, `narrateGame` and the narrator's rule for a row that cannot be pressed; the strip's Next and Choose, in `banner-hints` and `strip` | C44 to C57, C82 to C86 |
| W-2 | Framework: shell | Y-3, W-1, step 14a's V-1 | `journal` and its four inner parts; `tab-strip`'s `narrow`; `tip-prompt` | C58 to C65 |
| W-3 | Framework: shell | Y-3, Y-4, M-14b | `difficulty-row` and `story-start`, with the port's `canPlus` and `difficulty` and the two facts in `Screen.svelte`; each Controls row's switch and `host.setTap`; `plus-offer` and the marked save card | C66 to C70, C87 |
| Z-1 to Z-3 | Examples | the units each uses, published as preview packages | the three examples, one pull request each | C71 to C73 |
| T-1 to T-3 | Site | its example merged | the three preview rows | C74 |

Y-0 and M-14b are done. Y-1, Y-3 and Y-4 can run beside one another. Y-2 follows Y-1. Y-1 to Y-3 put `talk`,
`sequences`, `journal`, `tips` and `difficulty` under `packages/extensions/`, so they wait on the
[extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md#units)'s EX-0, and on EX-1 for
`Extension.check`. Their core halves (the control hold, the rule manager's `run`, the two feedback lines and
`Game.plus`) are core's and wait on neither. The W units wait on EX-2 and HUD-1 as well. Criteria C88 to C106
came with the approved mockups, and each names its unit. Each unit ends with the
feature map, the READMEs of the packages it changed, and the roadmap and queue rows brought up to date. Step 14b
is done when every unit is merged and the owner has approved the real screenshots. Criteria C75 to C77 belong to
no one unit and are checked at the end. Criteria C78 to C87 were added in the revision, and each names its unit.

## Acceptance criteria

Each is a named test, a measured number or a picture a reviewer reads.

**The splits (Y-0)**

- C1. `parameters.ts` is in `rule-parameters`. `life`, `levels`, `goals`, `paths`, core's `index.ts` and the tools
  read it there. `core/rules` is 28 lines lower than before the unit, and no test changes.
- C2. The presets' rows and the palettes' rows are drawn by `access-rows`. Every journey and golden picture of
  the Accessibility screen passes unchanged, and `shell/screens` is at least 30 lines lower than before the unit.
- C3. The episode's bookkeeping is in `episode-run`. The journeys of the example One more episode pass unchanged,
  and `shell/play` is 315 or under.
- C4. `Speaker` and `browserSpeaker` are in `speech`. Every existing test of the menus read aloud passes with only
  its import changed.
- C5. Each split moves lines and adds none to the part it leaves: `core/rules`, `shell/screens`, `shell/play`
  and `shell/access` are each lower than before the unit.
- C6. Both architecture tests pass. `bun scripts/check-line-budgets.ts` passes, and no existing part in
  `packages/shell/tests/parts.ts` or in `coreParts` has a budget higher than at 03c0f706.

**The control hold and talks (Y-1)**

- C7. While `holds` answers true for player 1 of two, player 1's `isDown`, `wasPressed`, `heldTicks` and `stick`
  read as nothing pressed, a command player 1 sent still runs, and player 2's input reads as sent.
- C8. A rule that opens a talk on tick N leaves tick N's input as sent, and tick N+1 is held. The tick whose
  command closes the talk is still held, and the next is not.
- C9. An action held down when a hold ends is not down and is not a press until it has been up for a tick. A
  stick held through the hold reads at once.
- C10. A rollback session where the input that ends a hold arrives late ends on the confirmed hash of a session
  where it arrived in time. A seek in a replay to a tick just after a hold masks the same actions. No file under
  `packages/core/src/features/rollback/` changes.
- C11. With three cards about one thing, the card with the most conditions that pass opens. With a tie, the
  higher `priority` opens, then the earlier file, then the earlier card. The same facts open the same card after
  a save and a load, and in a replay.
- C12. A line's `then` changes a fact as the line shows. A choice's `then` runs and its `goto` opens the named
  card. A choice whose conditions do not pass has `open: false`, `choose` returns false for it, and it becomes
  open on the tick its conditions pass.
- C13. A card with `"opens": "auto"` opens by itself on the first tick its conditions pass and the player has no
  talk open, sets its `seen` flag and never opens by itself again, also after a load.
- C14. Every line shown and every choice taken is one line of the log, as message names. With 301 lines said the
  log holds the newest 300. A save keeps it, and a load gives back the same lines.
- C15. `talk.next` and `talk.choose` sent as commands by player 2 change player 2's talk and never player 1's.
  `talk.start`, `talk.open` and `talk.say` sent as commands change nothing and return false.
- C16. `say` writes one `line` to the feedback list and one line to the log, holds nobody, and gives the same
  hash as the same game with the feedback list never read.
- C17. Each `dialogue` row of the check table is one test: the file, the line, the sentence and the fix.
  `createTalker` throws the first sentence for the same file.
- C18. A recorded play that opens a talk, takes a choice and ends it replays to the same hash. A save in the
  middle of the talk loads into the same card and line. The manager's `run` writes nothing to `fired`.
- C19. A game that builds its dialogue in code, with no JSON file, hands it to `createTalker` and passes C11 to
  C14.

**Sequences (Y-2)**

- C20. Each of the nine rows of the step table has a test for what it runs and when it is done.
- C21. A save taken on each step of the example sequence loads into the same step with the same `own` data, and
  the run ends on the hash of the run that was never saved. A recorded play of it replays to the same hash.
- C22. A run started for player 2 holds player 2 and not player 1. A run started for nobody holds both. `start`
  returns false for a run that would hold a player already held by a run.
- C23. A `together` of a `move` and a `wait` is done on the tick the later of the two is done. A `together` in
  a `together`, and one of 1 or 5 steps, fails the schema.
- C24. A `call` runs the registered step each tick with its `params` and its own data until it answers `'done'`.
  `start` throws a plain sentence for a sequence whose `call` names a step nobody registered.
- C25. Skipping a `skippable` run on each of its steps leaves the facts, the items, the log and every actor's
  place of the same run played to its end with no input. `skip` returns false for a run that is not `skippable`,
  and `sequences.skip` from a player the run does not hold changes nothing.
- C26. `registerStep('camera.pan', …)` throws while `frameworkStepParams` has no such name. With one name added
  to the table in a test, that step runs, is finished by a skip through its `finish`, and resumes after a save,
  with no change to `sequenceSchema`.
- C27. A `say` with a `card` opens that card for the run's player, and the step is done on the tick the talk
  ends. A `say` with `words` is in the log and on the feedback list once.
- C28. `sequenceSchema` and `dialogueSchema` hold no condition type and no action type of their own: each `when`
  parses with the rule schema's condition and each `then` with `ruleAction`.
- C29. Each `sequence` row of the check table is one test: the file, the line, the sentence and the fix.

**The Journal's facts, tips and difficulty (Y-3)**

- C30. `findThing` returns true the first time, sets `found.<file>.<id>` and writes one notice with the thing's
  icon and name. A second call returns false and writes nothing. `foundCount` answers 1 of 3.
- C31. `showTip` returns true the first time, sets `tip.<file>.<id>` and writes one `tip` line. A second call,
  and a call after a save and a load, returns false and writes nothing.
- C32. `difficultyOf` answers the file's `default` for a memory that never had the quality, and for a save made
  before this step. After `setDifficulty` to the next harder level the quality `difficulty` is 1.
- C33. A recorded play that sends `difficulty.set` in its middle replays to the same hash, and the level changes
  on the same tick. Sent late in a rollback session, it ends on the confirmed hash of the session with no late
  input. A level the file does not have changes nothing.
- C34. Each `found`, `tips` and `difficulty` row of the check table is one test: the file, the line, the sentence
  and the fix.
- C35. The five kinds are in `coreKinds`. A game whose own kind is named `dialogue`, `sequence`, `found`, `tips`
  or `difficulty` fails `automata check` with a plain sentence. A changed file of each kind is taken live.
- C36. A `select` file with a `journal` tab parses. A Journal tab with no inner tab, and one that names a file
  `automata.json` does not list, each fail `automata check` with the sentence in the table.
- C37. A game that builds its found things, tips and difficulty levels in code, with no JSON file, passes C30 to
  C32.

**New Game+ (Y-4)**

- C38. What `Game.plus` returns reaches the next `init` as `start.plus.kept`, with `cycle` 1. A New Game+ of that
  run has `cycle` 2. A game with no `plus` never has `start.plus`.
- C39. A save of a New Game+ run has `plus`, and the Autosave written at the last win of a game that has `plus`
  has `finished`. `list()` and `playable()` give both. A save file from before this step reads as it did, with
  neither.
- C40. A version step added with `addVersionStep(gameId, 'plus', …)` moves `kept` forward when an older save is
  the source of a New Game+.
- C41. A recorded New Game+ run replays to the same hash: its `Play` holds `plus`, and `replayPlay` begins from
  it.
- C42. The session answers that a New Game+ can start only when the game has `plus` and the newest save that
  reads is finished. The event `new-game-plus` starts the run and writes the Autosave before the first tick.
  `shell/navigate` has no more lines than before the unit.
- C43. A flow whose `new-game-plus` screen does not say where `new-game-plus` goes fails `automata check` with
  the sentence in the table.

**The talk box, subtitles and reading aloud (W-1)**

- C44. A journey opens a talk, reads two lines and takes a choice by keys, by a gamepad and by touch. The box is
  drawn from `host.game.talk`, and the journey passes with the dialogue file not served to the page.
- C45. While the box shows, the arrows and the d-pad move the focus among the choices and the game's input
  holds no direction. The press that opened the talk does not press Next. After `use` is remapped to another
  key, that key presses the focused button.
- C46. A choice that is not open is dimmed, has `aria-disabled="true"`, takes the focus, and a press on it
  sends no command. With "Read menus out loud" on it is read as its words and "Not available", by the narrator's
  rule for a part with `aria-disabled="true"` and no row note.
- C47. At every mockup size and in each of the six languages the box is at most half of the safe box, or in
  the short frames what two lines of words and the choices two to a row need. A long line scrolls inside it, and
  Next or every choice is in sight with a target of 44 px or more.
- C48. In couch play with two talks open, one box shows with player 1's chip, and player 2's shows when the
  first has ended. In an online match a talk of a player on another page is not drawn.
- C49. While `held` is true the on-screen game controls, the action hints and the Select button are not drawn,
  a `select` press opens nothing, and the pause button is drawn.
- C50. Pause during a talk and during a sequence steps no tick. Resume shows the same line and the run goes on
  at the same step. `pauseHolderNames` gains no name.
- C51. A `line` shows as "Speaker: words" for its `ticks`, counted on the game's tick: it is still there after
  10 s of pause and gone the tick its time is up. At most 2 show. A line of the talk box is not shown as a
  subtitle.
- C52. `subtitles` off draws no spoken line. Each of the three sizes and the three backgrounds changes the line
  and the sample row. With More contrast, None draws as Dim and the words pass the contrast rule. Help hearing
  turns `subtitles` on.
- C53. A cue's caption draws in the size and background chosen, keeps its arrow, follows its own switch, and
  stays 240 ticks on the game's tick. `takeCues` has one caller in the shell, in `access`.
- C54. With a test `Speaker`: a `menu` line stops the line being said and empties the queue. A `talk` line drops
  an older `talk` line waiting and waits for a `game` line to end. A fourth `game` line waiting pushes out the
  oldest.
- C55. With `narrateGame` off no talk line, notice, tip, sign or cue is spoken, and the menus still are. With it
  on each is spoken once. A device that never stored `narrateGame` starts it at its `narrate`. Help seeing turns
  both on.
- C56. In a replay the box shows each line with no button, moved on by the round's own commands, and the replay
  ends as the round did.
- C57. The automated accessibility check passes on the talk box, a subtitle and the subtitle settings, at
  Normal and More contrast.

**The Journal and the tip (W-2)**

- C58. Select shows a Journal tab with the four inner tabs in the order Goals, Found, Talk, Tips. A `journal`
  tab with no `tips` key shows three. A `select` file with no `journal` tab shows no Journal.
- C59. Goals lists each open goal under "To do now", those that are not optional first, an optional one with
  the word "Optional", each done goal under "Done", and a closed goal with "No longer open". A locked goal is
  not in the page.
- C60. Found lists the things found under their groups with "2 of 3" where the file asks for counts. A thing
  not found is not in the page. Choosing a thing opens its card, and Back closes the card before Select.
- C61. Talk shows the log from the oldest line to the newest and opens at the bottom. A choice taken reads
  "You: …". After the language is changed every line is in the new language. A log of 300 lines starts with
  "Earlier lines are not kept".
- C62. Tips lists the tips seen in the file's order, each with the button the action has now, and it changes
  when the action is remapped.
- C63. At every width the inner tabs are four icons with the word on the open one, with every target 44 px or
  more. At 360 by 640 and 1280 by 720 they are one strip. In the 640 by 212 and 640 by 183 boxes they sit two to
  a row beside one compact row with dots. No drop-down is drawn.
  Left and right move along it. The shoulder buttons and the `[` and `]` keys step Select's own tabs.
- C64. One journey for each inner tab opens it and reads it by keys, by a gamepad and by touch.
- C65. A tip shows once with its live button, is said once as "Tip: …" when `narrateGame` is on, and leaves on
  the tick the player does its action or after 480 ticks. A second tip waits for the first. A tip fired during a
  hold shows when the hold ends. The tick count goes on while it shows, and a replay shows none.

**Accessibility extras and New Game+ on the screen (W-3)**

- C66. The difficulty row lists the file's levels with the level now chosen. Choosing one from the pause screen
  changes `difficultyOf` before the next tick. A new game sends the remembered level on its first tick, and the
  round's replay plays at that level. A loaded save shows its own level and leaves the remembered pick alone.
- C67. In an online match each difficulty row has `aria-disabled="true"`, takes the focus, is read with
  "Cannot be changed in an online match", which a `RowNote` draws under the rows, and a press sends no command.
- C68. Each Controls row of an action with `canTap` has a switch. With it on, one press of that action on a
  keyboard and on a gamepad holds it until the next press, and the other actions are as before. In couch play
  player 2's switch changes only player 2. The all-at-once switch sets every row.
- C69. A journey wins the example, sits through the credits, sees the offer, presses "New Game+" and is in play
  with `cycle` 1. The offer shows no "New Game+" button when `can-plus` is false. The main menu's button shows
  only when it is true.
- C70. A save of the first New Game+ run says "New Game+" on its card, and one of the second says
  "New Game+ 2". At 640 by 183 and the biggest text size the card's words stay inside it in all six languages.

**Examples and Site (Z, T)**

- C71. Each of the three examples has its page, readme, harness case, feature-map rows and index row, and its
  two Node tests pass.
- C72. Each example is played through by touch, by keys and by a gamepad in a journey, and its real screenshots
  at the mockup sizes are in its pull request.
- C73. Each readme lists the rows the example shows, and its harness case has a step for every row.
- C74. The Site shows a preview row for each example, in the order above.

**The whole step**

- C75. The thirty-six message keys are in all six languages, the existing fit tests pass, and no key repeats one
  of step 14's or step 14a's.
- C76. Every function named in [Core design](#core-design) is exported from `@automataframework/core` and called
  by a test with data built in code.
- C77. `bun scripts/check-line-budgets.ts` passes after every unit, and no existing part has a budget higher than
  at 03c0f706.

**Added in the revision**

- C78. Y-1. After a tick with a held player, `context().now` is the inputs as sent, with that player's `down`
  and `sticks` as sent, and a `Play` recorded over the hold holds them. In a game with no `holds`, `game.update`
  is handed the very `inputs` object `step` was given, and every existing test of replays and rollback passes
  unchanged.
- C79. Y-1. A system in the `input` group and `game.update` are handed the inputs the game reads: for a held
  player, `inputs[player].down` is empty there, and a system that reads it does not act.
- C80. Y-4. A `Play` of a New Game+ run has `plus`, and one of any other run has none and replays as before.
  The same recorded run with `plus` taken out of the `Play` does not replay to the same hash.
- C81. Y-4. The step that wins a game with `plus` at its last episode writes the Autosave with `finished`, though
  the state has an outcome. A game with no `plus` writes none, and its Continue after a win is as it is today.
  With the page loaded again on a finished save of cycle 1, `new-game-plus` starts cycle 2.
- C82. W-1. With `use` bound to Space, to Enter and to a pad's A, one press moves the talk on by exactly one
  line, and one press takes exactly one choice. One journey for each of the three.
- C83. W-1. On the pause screen, on a question and under a dialog, the talk box and the tip are not in the page.
  Resume puts the box back with the focus on Next or on the first choice. A new line moves the focus to its Next
  or its first choice.
- C84. W-1. The right stick scrolls a long line's words in the talk box. `shell/root` has no more lines than
  before the unit.
- C85. W-1. The controls strip under the game says Next on a line with none, and Choose on a line with choices,
  while the box shows, for touch, a pad and keys. `shell/strip` is 100 or under.
- C86. W-1. With the clock moved on 10 s and no tick stepped, a cue's caption and a spoken line are still drawn.
  No `setTimeout` ends either.
- C87. W-3. The remembered level is sent once on a new game started by a game whose `start` is `play`, by
  `new-game` and by a couch game's `start`. Nothing is sent on a load, the next episode, a retry or in an online
  match. The row is not drawn for a page that names no difficulty file.

**What the approved mockups added (rev 5 and its review)**

- C88. W-2. On a computer the Select panel's title is "Select" on every tab. On a phone it is the open tab's
  name.
- C89. W-3. In couch play "Change colour" is a row of its own under the open player's heading, 44 px or taller
  at 360 by 640 and at 1280 by 720, clear of every key box. Its swatch draws the player's mark shape, and reads
  in each of the palettes and in greyscale.
- C90. W-1. At 1280 by 720 on touch a subtitle is at the bottom centre and overlaps no pad. In the 640 by 212
  box, with pads that leave no clear place at the bottom, it sits over the play area above them. With room at
  the bottom it never moves up.
- C91. W-1. At 360 px of width the speaker's name is inline before the line, in English and Spanish, at Normal
  and Bigger text, for a short name and a long one.
- C92. W-2. Two tips fired on one tick show one after the other. A notice fired with the first tip shows beside
  it.
- C93. W-1 and W-2. In Spanish at Bigger text in a 640 by 183 box, a subtitle and a tip with no clear place
  beside the pads each drop the oldest line, then step the size down one level, then wait. Neither covers a pad
  or the player.
- C94. W-1. In a short box a talk with choices takes the full height. No HUD chip is drawn under it, Pause is
  drawn and works, and the chips come back when it closes.
- C95. W-2. At 360 px the phone's six tabs are 44 px each with their gaps. At 300 px the gaps are smaller and
  every tab is still 44 px.
- C96. W-1. In a short box the joined Select and Pause control is 89 by 44 px, 8 px from the top and the right,
  each half a 44 px target. At Bigger text the top-left chip row ends 8 px or more before it.
- C97. W-2. A dark notice's words measure 4.5:1 or more on the drawn pixels at Normal, More and Most contrast.
  At More and at Most its white rim is 1.5 px.
- C98. W-3. At 183 px of height with Bigger text the saves list shows one whole card at a time, with position
  dots. The subtitle sample scrolls with its row.
- C99. W-1. A browser test turns on "Read game text out loud", plays a spoken line and finds it in the speech
  queue once, with its speaker's name.
- C100. Z-1 to Z-3. A browser test on each example page presses "Click to try" by mouse and "Tap to try" on a
  touch frame, and the game starts.
- C101. W-1. On the 640 by 183 board with a cue's caption, every pad, the A pad's dashed ring included, keeps
  6 px or more from the box's edge and 8 px or more from Pause.
- C102. W-1. A talk with two choices, a talk with a line long enough to scroll, and a second player's talk with
  that player's chip each pass a shell test. The scrolled line keeps its choices in sight.
- C103. W-2. The Goals tab and the Talk tab each show their own line when empty. A Journal with one inner tab
  turned off shows a strip of three icons with no gap where the fourth was.
- C104. W-1. While a talk shows, the stick, the action buttons and Select are not drawn, and Pause is. A choice
  that is not open is dashed and says "Not available".
- C105. Y-1 to Y-3. `talk`, `sequences`, `journal`, `tips` and `difficulty` are folders under
  `packages/extensions/src/features/`, each at or under the budget this spec gives it. Core's `index.ts` exports
  none of their names. `Game.holds` and `Game.plus` are core's.
- C106. Y-1 to Y-3. `automata check` fails a `dialogue`, `sequence`, `found`, `tips` or `difficulty` file, and
  a rule action under one of their prefixes, when its extension is not listed, with the file, the line and the
  fix that names the extension to add.

## Verification

Framework, from the repository root (Node 24, pnpm 10, Bun), for every unit:

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm knip
pnpm typecheck
pnpm test
pnpm build
bun scripts/check-line-budgets.ts
git diff --check
```

A shell unit also runs its journeys with `pnpm test:browser`, then builds the test game and the starter with
`node scripts/preview.ts build <empty-output-directory>`, serves them and plays the change by touch, keys and a
gamepad. W-1 also plays a couch game with two talks and an online match in two browser windows with a talk open
in one. A real voice reading a line, a screen reader on the talk box and the owner's devices are tried in the
owner's walk, since no emulation proves them. Examples and Site run their own roots' checks. A check that could
not run is reported as not run.

This spec was checked before it was committed by a script that is not kept: every planned import against the
layer rule, every count against the budget script's output at 03c0f706, every link and anchor, every message key
against the shell's English file and the two earlier specs, and every example name against the Examples
repository and the two earlier specs.

## Calls made under overnight recommendation authorization

The owner's word of 2026-12-19 was "go with recommendations until I wake up". Every call below was made under it.
None is the owner's own choice yet. The owner may keep or overrule each one, and nothing is built until the
mockups are approved, so overruling any of them costs a change to this spec and no code.

**Since then.** The owner approved rev 5 of the mockups on 2026-12-19 and answered its three open calls. Answer
15a stands, and its other treatment, a second drop-down, is dropped. The owner also chose the extensions package
and the `"show"` rules, which the [extensions and HUD spec](2026-12-19-extensions-and-aaa-hud-design.md)
records. The other calls below stand.

### Three calls that narrow or set aside the owner's word

These come first because each one differs from something the owner said.

1. **The Talk log is bounded (answer 4a).** The owner's row says the Talk tab holds "every dialogue line said so
   far". This spec keeps the newest 300 and says so at the top of a full log. Without a bound a long game's save
   and every rollback copy grow without end. If overruled, `talkLogMost` goes, the log moves out of the state
   that a rollback copies, and criteria C14 and C61 change.
2. **The Journal's tabs on a small phone (answer 15a).** The owner asked for tabs in the Journal on 2026-12-16
   and ruled for drop-downs where options are many on 2026-12-09. This spec builds four icons under 480 px and
   has the mockup draw a second drop-down beside it. If the owner picks the drop-down, surface 4 and criterion
   C63 change, `tab-strip` gains nothing, and no core changes.
3. **Three combined examples.** The owner's preference of 2026-12-17 is one example for one thing. This spec
   has three examples for six rows, for step 14b only, as steps 14 and 14a did. If overruled, the three become
   six, one for each row, and units Z and T grow to six each.

### The fifteen pre-spec answers

| # | Question | Taken (the recommendation) | Why | If overruled |
|---|---|---|---|---|
| 1 | Where does an open talk live, and how do Next and a choice reach a replay? | **1a.** Plain data in the state for each player. Next and a choice are commands on `PlayerInput.commands` | a save, a replay and an online peer then show the same line with no second channel | the "Talks" section, Y-1 and W-1 change |
| 2 | Row 14-director says a sequence "holds the pause". Does it stop the ticks? | **2a.** No. It holds the player's controls through `Game.holds`, and core empties `down` and `sticks`, never `commands` | a sequence's waits are ticks, so stopping the ticks would stop the sequence. Step 14a's spec already keeps a sequence out of the pause holders | "The control hold" and criteria C7 to C10 change |
| 3 | Who is held, in couch play and online? | **3a.** A talk holds its one player. A sequence holds one player, or everyone when it names nobody. An online match never stops | one player's talk cannot freeze another player's game | `sequenceHolds`, C22 and C48 change |
| 4 | How long is the Talk log? | **4a.** The newest 300 lines, as message names, one log for each save | see the first call above | see the first call above |
| 5 | Is a storylet a kind of its own? | **5a.** No. It is a `dialogue` card with `"opens": "auto"` | the row says "the same card, so one system serves both" | a `storylet` kind is added, and C13 moves to it |
| 6 | Which names become the framework's? | **6a.** Five kinds, five action prefixes and four fact prefixes, with `sequences`, `dialogue-box` and `tips` chosen to miss the music's `director`, the shell's `Dialog.svelte` and the loading tips | a clash found after the names ship costs every game a rename | the names change throughout, and nothing else |
| 7 | How does step 20 add camera steps? | **7a.** The schema's step types are closed. `call` runs a registered step, and `camera.` is reserved for step 20 | step 20 then adds steps with no change to the schema, the format or a saved run | step 20 adds step types to the schema and a format step |
| 8 | Is skip built now? | **8a.** The core half is: `skippable`, `skip`, `sequences.skip` and a finish for every step. No UI | "play comes back in the same state" is a property of each step, and it is cheapest to prove while the steps are written | `skip` and C25 move to step 20 |
| 9 | Where is the difficulty kept? | **9a.** In the state, as the quality `difficulty`, set by a command. The device remembers the last pick. The row is dimmed online | a setting never reaches a tick, and a replay must play at the level the round had | `difficulty` becomes a setting only, and a replay may differ |
| 10 | Is game text read by the menus' switch? | **10a.** No. A second switch, "Read game text out loud", and one speech queue for both | a player who wants menus read may not want every notice read over the game, and one voice needs one queue | `narrateGame` goes, and `narrate` covers both |
| 11 | What can a player change about subtitles? | **11a.** On or off, a size and a background. The speaker is named in words. A line lasts by the game's tick | the row asks for size and background. A speaker shown by colour alone fails a player who cannot tell the colours apart | the "Subtitles" section and C51 to C53 change |
| 12 | Is hold or toggle kept for each device? | **12a.** No. The one list for each player that core already applies to every device, with a switch on each Controls row | core's `Bindings.tap` already latches on keys and pads. Only the screen to set it is missing | a list for each device is a change to `Bindings` and to every saved setting |
| 13 | How does New Game+ start, and what is kept? | **13a.** `Game.plus` returns what is kept. The save is marked. The offer is a screen the shell makes, after the credits | the game alone knows what "kept" and "harder" mean. `carry` already means something else | "New Game+" and Y-4 change |
| 14 | Does a tip stop play? | **14a.** No. One shows at a time, with its live button, and leaves on the action or after 8 s | a tip that stops play is a modal, and a modal for every first meeting is what players skip | `tip-prompt` becomes a pause holder, and C65 changes |
| 15 | What do the Journal's four tabs become on a small phone? | **15a.** The mockup draws two treatments and recommends the first: four icons with the open tab's word | see the second call above | see the second call above |

### Smaller calls named in the pre-spec audit

1. **The feature is `sequences`, the box is `dialogue-box` and the kind is `tips`.** Each misses a name the
   framework already has.
2. **The Journal is one Select tab with four inner tabs**, not four Select tabs. Select's strip stays short.
3. **`tab-strip` is reused for the inner tabs.** Step 14a's V-1 placed it below every game screen for this.
4. **`play-overlays` stays immediately below `root`** and mounts the talk box, the subtitles and the tip.
5. **Cue captions and spoken lines share one look**, drawn by one part.
6. **A New Game+ save is marked in words**, never by a colour or an icon alone.
7. **`downloads` is split out by step 14's U-5**, which is what leaves `facade` room for `host.setTap`.

### Calls made in writing

1. **The log keeps message names, not `card` and `line`.** The audit's answer 4a named the card and the line.
   Message names survive a card being rewritten or moved, let a line spoken outside a card be logged, and let the
   Journal read the log with no dialogue file. The log's bound and where it is kept are as the audit said.
2. **An open talk carries its own words' names and each choice's `open`.** The shell then draws a talk built in
   code, and never asks whether a condition passes.
3. **A press never crosses a hold.** Core keeps `masked` in the context and in the memento. Without it the press
   that closes a talk opens it again.
4. **The hold is read as a tick begins**, so it starts one tick after the rule that opens a talk and ends one
   tick after the command that closes it.
5. **The rule manager gains `run`.** A line's `then` and a step's `run` are rule actions, and one runner for them
   is what "never a second rule system" asks.
6. **`rule-parameters` leaves `rules`** before either gains a line, so the table of shapes has room for steps 14a
   and 14b.
7. **`give` runs `items.give` by its name.** `sequences` then imports nothing of step 14a.
8. **`together` holds 2 to 4 leaf steps and never another `together`.** A run's place stays one number and a
   short list.
9. **A sequence that opens a talk cannot be `skippable`.** A choice cannot be finished for the player.
10. **`difficulty` is counted from the default**, so a memory without it reads the default and no save needs a
    step.
11. **A loaded save keeps its own difficulty.** The remembered pick is sent only on a new game.
12. **`narrateGame` starts at what `narrate` holds** on a device that never stored it, so a player who has a
    game's cues read today keeps them.
13. **A cue's caption is timed by the game's tick, 240 ticks**, where it is 4 s by the clock today. It then
    holds still on pause, as a subtitle does.
14. **The talk box takes the keys by one more clause in step 14a's rule**, and the game's `use` presses its
    focused button. It is not a game screen and holds no pause holder.
15. **Couch play shows one talk box at a time**, the lowest-numbered player's first.
16. **A tip waits for a hold to end**, and at most 8 wait.
17. **Each inner tab of the Journal is a part of its own**, and so are `access-rows`, `episode-run`, `speech`,
    `story-overlays` and `story-start`. Each exists so that an existing part gains no line it has no room for.
18. **`navigate` gains no line.** Its two `next-episode` lines each ask the session one question that covers
    `new-game-plus` too.
19. **`frameworkStepParams` is empty in this step.** It is the one table step 20 fills.
20. **The Journal lists no locked goal and no thing not found**, so it never gives away what is ahead.

### Calls made in the revision

An independent audit read the first draft against `main` dce00a89. Each call below answers one of its findings.

1. **The inputs as sent are never masked.** The first draft emptied a held player's input in `now`. Rollback
   predicts and corrects from `now` and records it, and `step` hands its own `inputs` to the groups and to
   `game.update`. The context now keeps a second pair, `seen` and `seenBefore`, which the game reads and `step`
   hands on. `now` stays as sent, and `rollback` does not change.
2. **A `Play` gains `plus`.** The first draft said a `Play` holds its `Start`. It copies fields from it, so
   `playOf` and `replayPlay` carry `plus` as they carry `carried`.
3. **One press, one command.** A key bound to `use` that also clicks the focused button sent two commands. The
   box keeps two rules between a click and a `use` press.
4. **The box and the tip are not drawn on a screen, a question or under a modal**, and a replay's box has no
   button. `PlayOverlays` stays in the page on the pause screen, so `story-overlays` decides.
5. **The box takes the focus** when it comes into the page and when its line changes.
6. **The right stick scrolls the words.** `items` is on the element that scrolls, and `padScroll`'s condition is
   changed in place.
7. **`strip` is touched.** `banner-hints` sees only what `strip.ts` hands it. `strip` goes to 100 of 100, with
   a named split if it would pass.
8. **The narrator reads a row that cannot be pressed.** `access/narrate.ts` gains one rule for
   `aria-disabled="true"`. The difficulty row draws its note with `RowNote` and imports `row-notes`.
9. **`canPlus` and `difficulty` are on the game port**, and `Screen.svelte` hands both to `shows`.
10. **`story-overlays` is a new part.** `play-overlays` is 65 of 80, which three mounts with their rules would
    pass.
11. **A finished run's Autosave is written directly**, since `canAutosave` is false for a state with an outcome,
    and only for a game that has `plus`, so no other game's Continue changes.
12. **New Game+ after the page is loaded again reads the finished save's own cycle** before it counts on.
13. **`access` stays the one caller of `takeCues`** and hands each cue to `subtitles` on the bus. `subtitles` has
    no timer.
14. **Four smaller points.** `registerStep` makes its own check of the reserved prefix. `episode-run` imports
    `preload` for `firstOpen`. `ControlRows.svelte` reads the chosen player's own list. `story-start` wraps
    `session.newGame`, the one call every new local game goes through.
15. **Counts are `main` 03c0f706's.** Step 14's two open pull requests merged while this spec was drafted and
    revised, so no part carries a pending mark. `play` is 350 of 350 and `navigate` is 447 of 450. Step 14a's own
    additions to both need the ways out its spec names. This step adds no line to either.

## Risks

- **This step stands on units that are not built.** Step 14a's commands, notice, game port and `audio` split
  are merged, and so is Y-0. Its `tab-strip` is not, and neither are the extensions and HUD spec's EX-0 to EX-2
  and HUD-1. A change to a seam in their review changes where a unit here puts its files. W-2 waits for V-1.
- **Build notes stand in for boards.** Rev 5 drew 26 boards and left the edge cases to tests. A case no test
  names can reach a player. C88 to C104 name every case the mockups and the review listed.
- **Tight parts.** `navigate` (447 of 450), `root` (350 of 350), `play` (350 of 350), `screens` (597 of 600),
  `look` (547 of 550), `shows` (93 of 100), `strip` (97 of 100), `play-overlays` (65 of 80), `start`
  (667 of 700) and `play-input` have little room. `screens` and `play` are split before they gain a line.
  `navigate`, `root` and `look` gain none. `play-overlays` gains one. `shows`, `strip`, `play-input` and
  `game-port` each have a named way out.
- **One key, two meanings.** A key bound to `use` often also presses the focused button. The box's two rules
  rest on the order a browser sends a key's events in, and criterion C82 is a journey for each of three keys.
- **The hold changes how every input is read.** `setInputs` is on every tick of every game. A game with no
  `holds` must hash exactly as before, and criterion C78 asks that every existing test of replays and rollback
  passes unchanged.
- **New kind names.** A game outside this repository that already has a kind named `dialogue`, `sequence`,
  `found`, `tips` or `difficulty` must rename it. The Examples use none.
- **Reserved fact names.** A game that already keeps a fact starting `talk.`, `sequence.`, `found.` or `tip.`, or
  a quality named `difficulty`, shares the name with the framework. `automata check` warns of one in a rules
  file.
- **A bounded log loses lines.** A very long game's Talk tab does not reach its first words. The tab says so.
- **Commands from a changed client.** A peer can send `talk.choose` with any index and `difficulty.set` with any
  level at any time. Each action checks the sender's own talk, the choice's conditions and the file's levels,
  and changes nothing otherwise.
- **The browser's voice differs by device.** Some browsers have no voice for a language, and some cut a long
  line. The queue is tested with a test voice, and a real one is tried in the owner's walk.
- **Skip is proved without its button.** Step 20 draws the ring. Criterion C25 proves the state, and no player
  can reach it until then.
- **Words in five languages are drafts** until a native read. The fit tests catch a word that leaves its row.
- **Three examples carry six rows.** Each readme lists its rows with the step that shows each, and the harness
  case has a step for every row.
