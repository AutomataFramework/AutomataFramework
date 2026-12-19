# Roadmap step 10b: multiplayer in core, on one screen (10b-l) and then online with rollback (10b-o)

**Status, 2026-12-19.** Step 10b is complete. The owner approved this spec and its multi-screen mockup after the second revision
passed design review. Local play is merged and green from L-1a through L-3 (Framework #279, #285, #286 and #288,
Examples #118 and Site #197). Framework’s O-1a (#270, #280 and #282) and O-1b (#287, #289, #290 and #291)
are merged and green. All seven packages, including `@automataframework/rooms`, shipped through OIDC trusted
publishing as `0.0.1-preview.275.sha-b49eed5`. **Play online** (O-2) merged in Examples #119, #120 and #121.
Site #198 (O-3) merged at `3df600a`. The owner confirmed that the physical-device walk passed
(L-1b through O-3) and skipped O-deploy for now. The Site keeps the zero-cost same-browser demo.

This spec covers two units built one after the other: **10b-l**, local play on one screen, and **10b-o**, online
rooms on Colyseus kept together by deterministic rollback. Each unit has its own public example that shows one thing,
its own harness case and its own Site row (owner, 2026-12-17: "1 example shows 1 thing").

Sources: `docs/superpowers/roadmap-details.md` rows 10b, 10b-l and 10b-o; `docs/queue.md` item 2;
`docs/owner-rules.md` lines of 2026-12-09 05:54 UTC (multiplayer in core), 2026-12-16 05:42 UTC (rollback, not
lockstep), 2026-12-16 02:45 UTC (touch first), 2026-12-16 02:21 UTC (touch is never given an extra step),
2026-12-08 13:16 UTC (a palette recolours players), 2026-12-09 05:04 UTC (six languages), 2026-12-09 14:23 UTC (over
budget: split, never raise), 2026-12-17 (separate examples; real screenshots on every device and orientation);
`AGENTS.md`; `REVIEW.md`. Code read at `main` ef4dfd13: `packages/core/src/features/{input,rollback,game}/`,
`packages/rooms/`, `packages/shell/src/features/{theme,controls-screen,touch-controls,top-bar}/`,
`packages/shell/messages/`, `playwright.config.ts` and `scripts/check-line-budgets.ts`.

**Goal:** up to four people play one game together, first on one screen with a gamepad or a key set each, then from
their own devices through a room they join by a four-character code. In both cases a recording of the play replays
to the same state hash.

**Architecture, in one paragraph.** Who is playing is part of the deterministic input, never of the device layer. A
player who is not there has `away: true` in that tick's input, and `step` keeps `state.players` in line with it. A
recording, a save and a rollback therefore carry joins and leaves with no code of their own. Which device feeds
which player is a small table of seats the shell owns and core's reader follows. Online, core has a pure rollback
session that knows nothing of networks. `packages/rooms` holds the room's rules as a plain state machine with two
adapters, a Colyseus server and a same-browser stand-in. The shell holds the lobby and the client adapter behind
one `RoomPort`. The server relays inputs and compares hashes. It never runs a game.

**Tech stack:** unit 10b-l adds no dependency. Unit 10b-o uses Colyseus, which the stack already names for this
step. `packages/rooms` pins `@colyseus/core` 0.18.30, `@colyseus/ws-transport` 0.18.5 and `zod` 4.6.6. O-1b adds
`@colyseus/sdk` as a runtime package an online game installs. The shell loads it only when the game has an `online`
file. Its version is pinned exactly and checked against the registry when O-1b starts.

## Product decisions

Settled by the owner, not reopened:

- Two units in order, local then online, each with its own example, harness case and Site row.
- 10b-l: a game says how many players it takes, 1 to 4, in its own files. A join screen where each player presses
  a button on their gamepad or key set to join, sees their place, colour and controls, and says Ready. They can
  leave or take Ready back. Players come and go from pause. Each player has their own controls and remapping. The
  controls strip and the pop-ups say which player. Fixed 60 Hz tick, seeded dice, and recordings that replay to the
  same hash.
- 10b-o: a room with a four-character code, made by one player and joined by the others, who ready up. Rollback,
  not lockstep. `hashState` checked every few ticks, with a plain-word notice when players no longer agree. A
  dropped player comes back. Connection, split and rejoin words in all six languages. The room server runs on a
  developer's own machine and in the tests at no cost. No build step deploys or spends.

### The eleven calls the owner approved with the mockup (2026-12-18)

1. **One touch seat per screen.** The shell has one set of on-screen controls. A tap on an open place once touch is
   taken shows a brief status hint, "Connect a gamepad or press a key to join". It blocks nothing.
2. **An unplugged gamepad and Resume.** When the players still active are at least `least`, Resume reads "Resume
   without Player N" and plays on. Otherwise Resume stays off, its words still 4.85 to 1 or better, and the status
   line says "Too few players".
3. **Continue fills saved places first.** A device that matches a saved place's device takes that place. Any other
   device takes a saved place with "Take it". The count may start once at least `least` players are ready, even if
   a saved place stays untaken. That place says "Sits out".
4. **The menu is flat.** Multiplayer opens straight onto Play together, Make a room and Join a room. Making a room
   takes three presses, not four. A mode the game cannot offer is not shown.
5. **Copy, Paste and Share.** O-1b ships Copy and Paste, and the device's own Share where `navigator.share`
   exists. Join links (`?room=XXXX`) wait for a follow-up.
6. **Too many wrong codes get honest words.** `packages/rooms` answers the cooldown with its own reason,
   `onlineTooManyTries`, shown as "Too many tries. Wait a minute." It no longer answers `onlineNoRoom`.
7. **Player 2's gold is `#a86a00`** in the red and green palettes. The golden pictures change with the owner's
   yes. Criterion L9 tests marks at 3 to 1 or more on the page colour `#f4f6f8`, the button colour `#e2e7ec` and a
   held place.
8. **One set of test sizes.** The tablet is 810 by 1080 and the computer is 1280 by 720, as `playwright.config.ts`
   has them.
9. **The Site's multiplayer frames.** On a phone a multiplayer example shows one window at a time, edge to edge,
   with a Window 1 / Window 2 switch. On a computer two frames side by side are each 360 px tall (board O7).
   The rule is for multiplayer examples only.
10. **Dark themes and dark scenes.** A theme with a dark page must give player colours that are 3 to 1 or more on
    its own page and button colours, and `automata check` tests it. For example the Normal palette's Player 4,
    `#a21caf`, becomes `#e879f9` on a dark page. The figures in the multiplayer examples carry a light outline or
    ring over a dark sky.
11. **When the 60 s hold runs out** the others see "Player N left the room". The notice is read from the `room`
    message, so a player who chooses to leave is never said to have "lost the line".

### The nine design decisions from the review

| # | Item | Decision |
|---|---|---|
| 1 | State on the place, rules once below | A taken place's pill is its next press. Only "Hold to leave" stands below |
| 2 | The hold ring round the mark | Kept, with two rails in the player's colour and "Leaving…" |
| 3 | The device hidden in the short box | Approved. The pill's glyph already says gamepad, keys or touch |
| 4 | A player's controls on a place from 900 px | Approved. Under 900 px the strip shows them |
| 5 | The Site on a phone | One window at a time, edge to edge (call 9) |
| 6 | Player 2's colour | `#a86a00`, and L9 tests the button colour too (call 7) |
| 7 | Tablet and computer sizes | 810 by 1080 and 1280 by 720 (call 8) |
| 8 | A player's HUD item in the short box | Mark, colour and number. The words stay in its spoken name |
| 9 | Lobby notices are dialogs | Kept for those that end a try or a match. States and events in play are pop-ups |

## Outcome

Four friends sit down at one computer. New game opens the join screen with four places, each saying how to come in.
One presses a button on a gamepad and takes place 1, in blue with a circle. Two more press theirs. The fourth
presses a key on the right side of the keyboard. Each presses again to say Ready. The screen counts 3, 2, 1 and the
game starts with four figures in four colours. Later one of them pauses, opens Players, holds their button to leave,
and the game goes on with three. The recording of that sitting, joins and leaves included, replays in Node to the
same hash.

Later still, two of them are at home. One opens Multiplayer, picks Make a room and reads out "K7QM". The other
picks Join a room and enters it. Both say Ready and play. A slow line shows as nothing at all, or as a figure that
snaps a little into place. When one of them walks through a dead spot, the other sees "Player 2 lost the line.
Their place is kept for a minute." and keeps playing. The first comes back by themselves and is dropped back into
the game.

## The approved design

The mockup drew boards L1 to L7 and O1 to O7 in English, Spanish and Portuguese, at Normal and Bigger text, in all
four palettes. This section records its rules, measurements and words, so the build needs nothing but this file.
The mockup is static HTML drawn with the shell's tokens. Its measurements show the layouts are possible. The build
is checked against its own screenshots (criteria L15 and O15).

### Sizes

| Profile | Size | Notes |
|---|---|---|
| Small phone, upright | 360 by 640 | touch |
| Small phone, sideways | 640 by 360 | the game's box is 640 by 212 |
| Short frame | 640 by 212 | an example's framed box, shown bare |
| Tablet | 810 by 1080 and 1080 by 810 | WebKit |
| Computer | 1280 by 720 | Chromium |

The mockup also drew 390 by 844, 820 by 1180, 1180 by 820 and 1440 by 900. They fall in the same layout bands as
the sizes above: words are 17 px under 900 px wide, 21 px from 900 px and 22 px from 1200 px. The tests run the
sizes in the table.

### Rules that hold on every screen

- **Nothing moves between live states.** A line that changes sits in a slot that already holds room for the longest
  thing it can say: the status line, the rule line, Resume and "Resume without Player N", Ready and "Take Ready
  back", Copy and Copied. A row of places is as tall as the tallest thing a place can show. A card is therefore one
  size through every state of its screen. Measured over 672 groups of live states: the heading moved 0.000 px up,
  down and sideways. The build's limit is 0.5 px.
- **The status and rule lines are one type size, 0.8em.** `controls-screen/Status.svelte` hides its line when empty
  today, so the sheet jumps when it speaks. It becomes a fixed-height slot.
- **A place has one height.** Places in a grid share one row height at every size. A tall card lines its mark, name
  and device from the top with the state at the foot.
- **Rows in pairs wrap.** A pair of menu rows stacks by itself when one of its words is wider than half the row.
  Portuguese "Configurações" takes a full row at Bigger text on a phone. At Bigger text on a phone the rows are
  2.5em tall and at least 44 px, so five rows fit 360 by 640.
- **The short box says less.** In the 212 px box Players shows only its count, "Players · 3", and the room-code row
  shows only the code. Both keep their full spoken names.
- **Every target is at least 44 px.** Every word is 4.5 to 1 or more, a switched-off button included. Every mark is
  3 to 1 or more on each surface it meets.
- **Outlines that say something are 3 to 1 or more.** Empty code boxes, digit keys and open online places use the
  quiet words colour `#4c5866`: 6.7 to 1 on the page colour and 5.8 to 1 on the button colour.
- **The top bar keeps its tokens** from `top-bar/top-bar.ts`: 8 px between the name and the buttons, the name held
  to two lines, and 14 px words under 400 px.
- **English says "Gamepad" everywhere.** `padGone` says "controller" today and `devicePad` says "Gamepad". Both
  say "gamepad" after L-1b.
- **Spanish and Portuguese name no gender for a player's state.** The ready state reads "Todo listo" and "Tudo
  pronto". The question form and the count follow the same rule.

### Local boards

**L1, Join.** The title "Who is playing?" never moves. A status slot under it says "Needs 2 players to start", "2 of
3 ready" or, as a filled pill, "Starting in 3". In the short box the title sits left and the status right. The
device that opened the screen holds place 1.

- An open place shows every way still free to come in, once: the gamepad button's picture, each free key set's key
  cap and, while no place holds touch, "Tap to join".
- A taken place shows its mark, colour, "Player N", its device ("Gamepad 1", "Keys 2", "Touch") and a pill. The
  pill is the player's next press, drawn as one: the glyph of that player's own input and "Ready?", outlined. Once
  ready it is filled, with a tick and "Ready".
- The only rule line is "Hold to leave". A fifth device that presses is told "The game is full." in that same
  slot.
- While a place is held to leave, step 10a's ring runs round its mark, two rails in the player's colour run from
  the left along the place's top and bottom edges, and the pill says "Leaving…". The rails touch nothing the place
  shows, so no mark or word is drawn on a tint. The lowest mark on any of the three surfaces is 3.11 to 1.
- In the 212 px box the places are always two columns of one-line places, a 2 by 2 grid, with the device hidden.
  This holds at Normal and at Bigger text.
- From 900 px wide a place is a tall card that also shows that player's controls.

**L2, Players from pause.** Pause has Resume, then a full-width row "Players · 3 playing", then Save, Load, Settings
and Main menu in wrapping pairs. Players opens the same places as the join screen, with everyone playing shown as
ready. Back and Resume share the last row at every size.

- When fewer than `least` are in, Resume is off. It is the same button dimmed, its words 4.85 to 1. Its reason,
  "Too few players", is in the status line under the title, in the words colour.
- A gamepad unplugged in play pauses the game and opens Players. The place is dashed in its own colour and says
  "Unplugged". Its pill is "Take over", outlined as a saved place's "Take it" is. Call 2 sets what Resume says.

**L3, Whose it is.** With two or more in, the controls strip starts with a player chip (mark, colour, "Player 2").
Chip, device and hints always belong to the player who pressed last. The strip names the device as the place does:
"Keys 2", not "Keyboard and mouse", which only the first place has. Hints page when they do not fit. A pop-up made
with a `player` shows the same chip before its words. A HUD item with a `player` shows mark, colour and name, keeps
mark and number in the short box, and hides while that place is empty.

**L4, Controls.** One drop-down per taken place. Its heading is the player's chip with the device at the right
end. The refusal line, "That key is Player 2's.", has reserved room under the list and carries that player's chip.
In the 212 px box the card is two columns, and the row in use is scrolled into view. A two-line key cap has 0.3em
of room above and below.

**L5, Continue.** A saved place keeps its colour and mark inside a dashed line, says "Saved", and its pill is "Take
it". A place that was not in the save is open as on New game. Call 3 sets who takes which place and when the count
may start.

**L6, Colours and marks.** The four marks are circle, square, triangle and diamond, in place order.

| Palette | Player 1 | Player 2 | Player 3 | Player 4 |
|---|---|---|---|---|
| Normal | `#2f5bff` | `#c2410c` | `#0f7b6c` | `#a21caf` |
| Red is hard to see, Green is hard to see | `#0072b2` | `#a86a00` | `#3b0fb0` | `#8f1d4f` |
| Blue is hard to see | `#d55e00` | `#007c7a` | `#7c3aed` | `#1f2937` |

Lowest contrast of a mark, worked out from these colours: 3.57 to 1 on the page colour `#f4f6f8` and 3.11 to 1 on
the button colour `#e2e7ec`, both the Blue palette's Player 1. A held place is still the button colour, so its
figure is the same. Today's gold `#e69f00` is 2.08 to 1 on the page and 1.81 to 1 on the button, which is why it
goes. In the red and green palettes Players 1 and 3 are both blue to those eyes and differ by lightness, so the
marks carry the difference.

On the test game's dark sky `#1e2b55`, 10 of these 12 colours are under 3 to 1 as figures, and the lowest is 1.07
to 1. Call 10 answers this: `#e879f9` is 5.57 to 1 on that sky where `#a21caf` is 2.17 to 1.

**L7, Example and Site.** "Play together" on the Site is one frame, in play, with four figures, four HUD items and
a pop-up that names a player. On a phone the frame runs edge to edge. Multiplayer is a new group in the Site's
examples list.

### Online boards

**O1, Menu.** The menu shows Single player and Multiplayer where the game takes more than one player. Single
player starts at once with place 1 alone. Multiplayer lists Play together, Make a room and Join a room. Each row
says what it means in the shell's small second line: "Up to 4 players on this device" and "Each on their own
device, with a room code". The two room rows show only with an `online` file. Without one, Multiplayer opens the
join screen directly.

**O2, Room.** The room shows its code, a Copy button, the status slot and one place per `room.places` entry up to
`most`. The server sends only `{ place, ready, connected }` for a place, so an online place has no device and no
name of its own and is not a button.

- A place shows mark, "Player N" and one pill. Your own place is outlined and its pill says "You", with a tick
  once you are ready. Another player's pill says "Ready" with a tick, "Not ready" or, in a match, "Lost the line".
  An open place has a dashed outline at 6.7 to 1 and says "Open".
- One button names the press it will make: "Ready", then "Take Ready back". The state lives on the place.
- The status slot says "Waiting for players…", "1 of 2 ready" or "Starting in 3". The count comes from
  `room.count`.
- Copy and Copied share one slot, so the code does not move. Share sits beside Copy where `navigator.share`
  exists.

**O3, Join a room.** One letter grid serves touch, a gamepad and keys, and a keyboard may type into it. Every key
is 44 px or more with 4 px between, so the grid needs 356 px. The eight digits are outlined so they do not read as
letters. The fourth character joins, so there is no Join button. Paste reads the clipboard, keeps the characters
the code's alphabet has and fills the boxes.

**O4, In play.** Notices over the game are pop-ups. They keep clear of controls and HUD items.

| Notice | Kind | Look |
|---|---|---|
| `onlineWaitingFor`, `onlineYouLostLine`, `onlineSplit` | a state | no close button, a moving progress bar, goes by itself |
| `onlineLostLine`, `onlineBack`, `onlineLeft`, `onlineTogether` | an event | keeps its close button |

`onlineTogether` takes the split notice's place in the same pop-up, so the two never stack. The menu in a match is
titled "Game menu", not "Paused", and says "The match keeps going." It has Back to the game, the room code as a
row, Settings and Leave room. It has no Save or Load.

**O5, Endings.** Notices that end a try or a match are dialogs. Each fits whole in the 212 px box at Bigger text,
where its answers sit side by side.

| Dialog | Answers | Then |
|---|---|---|
| `onlineWaking` | a quiet Back, with a moving bar | the room, once connected |
| `onlineNoServer` | Try again, Back | Try again makes the same join again |
| `onlineNoRoom` | OK | an empty letter grid |
| `onlineTooManyTries` | OK | an empty letter grid |
| `onlineRoomFull`, `onlineRoomPlaying` | OK | the letter grid |
| `onlineCouldNotReturn` | Join a room, Back | the same code is joined again at once |
| `onlineCannotKeep` | OK | the room, with the connected players in their places |
| `onlineTooFew` | OK | the room, with only those still connected |

The mockup drew the first eight as it found them. `onlineTooManyTries` takes the wrong-code dialog's layout. The
two rooms after OK differ. After "Could not keep together" the players still connected keep their places, nobody
is ready, and they are normally at least `least`, so Ready plays again. After "Too few" fewer than `least` are
connected, so the room says "Waiting for players…". In both the code is still good.

**O6, Every notice** is shot whole at each size in its longest language at Bigger text (criterion O12).

**O7, Example and Site.** "Play online" on a computer is two frames of the same game joined by the same-browser
stand-in, with three controls outside the game. Each frame is 360 px tall: bar 52, box 212, strip 96. On a phone
one window shows at a time (call 9). Both keep running.

## Unit 10b-l: local play on one screen

### How it works

**A game says how many players it takes.** The flow file (`screens/`, kind `flow`) takes
`"players": { "least": 1, "most": 4 }`. Left out, it is 1 and 1 and nothing in this spec shows. `least` is at least
1, `most` at most 4, `least` no more than `most`. A flow with `most` over 1 names a state that shows the shell's own
screen `"join"` with where its events `start` and `back` go. `automata check` names each mistake in plain words
with its fix, in all six languages.

**Places and seats (merged, #279).** A place is a player's number, 0 to `most` less 1. Its colour and mark never
change while they hold it. A seat says which devices feed a place:
`type Seat = { pad?: number; keys?: number; mouse?: boolean } | null`. An empty object takes touch alone and `null`
means nobody is there. With no seats given, seat `n` is `{ pad: n, keys: n, mouse: n === 0 }`, which is what the
reader did before, so a game for one player reads the same inputs.

**Away is an input (merged, #279).** `PlayerInput` has `away?: true` and the reader gives it for an empty seat.
`Start` has `here?: number[]`, the places taken at the start, left out when it is all of them. At the top of
`step`, `state.players` becomes the places whose input is not away, in place order. `playersJoined()` and
`playersLeft()` give the places that came or went on this tick. They are worked out from the state and the inputs
alone, so a replay and a rollback give the same answers. A game keeps one figure for each `id` in `state.players`.

**Joining (the shell's `join` screen).** One rule on every device, touch first: **press to join, press again for
Ready, press once more to take Ready back, hold to leave.** A gamepad's button is `button:0`. A key set's key is
the first key of its first button action, shown as a key cap. On a touch screen or with a mouse the press is a tap
on a place. A joining device takes the lowest empty place. When every taken place is ready and at least `least` are
taken, a count of 3, 2, 1 runs and the game starts. A press that takes Ready back, a join or a leave stops the
count. Back, from a device with no place, or the screen's Back button, returns to the menu.

**One touch seat (call 1).** The on-screen controls are one player's. "Tap to join" shows on open places only
while no place holds touch. After that a tap on an open place joins nobody and the status line says "Connect a
gamepad or press a key to join" for three seconds, then returns to what it said. The mouse goes with key set 0,
so a click on a place is that seat's press.

**Coming and going from pause.** In a game with `most` over 1 the pause screen has a Players row that opens the
same places. A new device presses to join and a player holds to leave. No tick runs while paused, so a change is
simply the first input after Resume: recorded, hashed and replayed like any other.

**A gamepad comes unplugged in play (call 2).** Play pauses and Players opens with that place marked. Plugging the
gamepad back in gives the place back. A press on any device without a place takes it over. If nobody does, Resume
reads "Resume without Player N" while the other active players are at least `least`, and that place is away from
the next tick. With fewer, Resume is off and the status line says "Too few players". This replaces the one-line
`padGone` notice only in games with `most` over 1.

**Each player's own controls.** The Controls screen has one drop-down per taken place. A key change is kept with
the key set, since its keys are a part of the keyboard, whoever sits there. A gamepad change is kept with the
place. Both are where they are kept today (`settings.bindings[n]`), so no stored setting changes shape. A key that
another player's key set holds is refused with words, never swapped across players.

**Four colours and marks.** Every palette gives the four player colours of board L6 and the look gives four marks.
Two things change in `theme/`:

- `lookOf` spreads `shellPalettes[name]` over the look today, so a two-colour `player` list replaces a longer
  one, and `playerMarks` is replaced whole. Both become merges by index: a theme's first two colours lie over the
  shell's first two and Players 3 and 4 keep the shell's. No player ever shares a colour or a mark by accident.
- `automata check` warns when a game's `most` is more than the player colours or marks its theme gives, naming
  which players fall back to the shell's own.

**Dark themes (call 10).** For each palette, `automata check` works out each of the first `most` player colours
against the theme's own page and button colours. Under 3 to 1 is a finding that names the colour, the surface and
the ratio. The shell's own look is light and passes. A theme with a dark page must give its own player colours.

**Saves and Continue (call 3).** A save keeps `state.players`. The shell keeps each saved place's seat beside the
save, outside the hashed state. Continue in a game with `most` over 1 goes through the join screen with the saved
places shown. A device whose gamepad index or key set matches a saved place's seat takes that place with its first
press. Any other device takes the lowest untaken saved place, shown as "Take it", and only then the lowest open
place. The count starts once every taken place is ready and at least `least` are taken. A saved place nobody took
says "Sits out" and is away on the first tick.

### Acceptance criteria, 10b-l

Core, merged in #279:

- **L1. Old plays do not move.** Every recording kept in the Framework and Examples repos replays to its recorded
  hash. A state, a save and a `Play` from a game for one player are byte for byte what they were.
- **L2. Away drives `state.players`** (`packages/core/tests/features/game/players.test.ts`).
- **L3. Joins and leaves replay** (`packages/core/tests/features/plays/plays.test.ts`).
- **L4. Seats** (`packages/core/tests/features/input/seats.test.ts`, with the existing `read` tests untouched).
- **L5. Node only** (`packages/core/tests/node-only.test.ts`).

Shell and tools, unit L-1b:

- **L6. The flow's players.** Schema tests for `players` (defaults, each bound, `least` over `most`). `automata
  check` names a flow with `most` over 1 and no `join` state, and a `join` state with no `start` or `back`, each
  with its fix.
- **L7. The join rules, as a pure machine.** With an injected clock: press joins the lowest empty place; press
  again readies; again un-readies; a hold of the ring's time leaves; all ready with `least` in starts the count
  and the count ends in `start`; a join, a leave or an un-ready stops it; a fifth device is told the game is full;
  the opening device sits in place 1; a tap on an open place with touch taken joins nobody and sets the hint for
  three seconds (`packages/shell/tests/features/seats/seats.test.ts`).
- **L8. The journey, on three profiles.** `packages/shell/tests/journeys/join.spec.ts` on the small phone, the
  tablet and the computer, with the journeys' gamepad stand-in at four gamepads: New game shows the join screen;
  two gamepads and a key set join and ready; the count runs; three figures show; each place's input moves only its
  own figure, read from the state half a second in and three seconds later; pause, Players, a fourth joins and the
  first leaves; Resume; `state.players` is `[1, 2, 3]`. On the small phone a tap joins, a tap readies and a held
  tap leaves. The test game gains a `most: 4` flow for this.
- **L9. Four colours, four marks, every palette, three surfaces.** A test reads each palette's four player
  colours and the four marks: all four differ; each colour is at least 3 to 1 against the page colour `#f4f6f8`
  and the button colour `#e2e7ec`; a place held to leave still draws its mark on the button colour; `playerColours`
  hands a game all four. A theme that gives two colours keeps the shell's third and fourth
  (`packages/shell/tests/features/theme/`).
- **L10. Whose it is.** A journey: the strip shows the chip of the player who pressed last, that player's device
  as their place names it, and that player's key caps or gamepad pictures; `popup('x', { player: 1 })` shows
  "Player 2" in every one of the six languages; a HUD item of an empty place is not drawn.
- **L11. Each player's controls.** A journey: Player 2's drop-down changes a key of key set 1 and Player 2's next
  input uses it while Player 1's is unchanged; taking a key Player 1 holds is refused with its words; after a
  reload the change is still with that key set (`packages/shell/tests/journeys/join-controls.spec.ts`).
- **L12. Unplugged.** A journey: gamepad 1 goes away in play; play pauses with place 2 marked; Resume reads
  "Resume without Player 2" and plays on with that place away. A second run with `least` 3 and three players:
  Resume is off and the status line says "Too few players"; a press on an unseated gamepad takes the place and
  Resume plays on with the same `state.players`.
- **L13. Recording parity, browser to Node.** The journey records its sitting, and `automata replay` in Node ends
  on the same hash.
- **L14. One-player games see nothing.** The starter and every existing example show no join screen, no Players
  row and no chip. Their journeys are unchanged. Their pictures change only where `#a86a00` replaces today's gold.
- **L15. Beside the mockup.** Each new screen is shot at every size in the table above and compared with its
  board. The heading's position is read in every live state of a screen and differs by under 0.5 px. No word
  leaves its button at Bigger text in any of the six languages.
- **L16. Dark themes and short themes.** `automata check` on a fixture theme with a dark page and the shell's
  player colours names each colour under 3 to 1 with its fix. On a fixture game with `most` 4 and two theme
  colours it warns and names Players 3 and 4 (`packages/tools/tests/features/check/`).
- **L17. Continue.** A journey: a save with three players; a matching gamepad takes its saved place; another
  device takes the next saved place; with `least` 2 the count runs while the third place says "Sits out", and that
  place is away on the first tick.

Examples and Site:

- **L18. The example "Play together"** (`examples/core/play-together/`): a tiny game for 1 to 4 that shows only
  this unit: join, four colours, a pop-up that names a player, coming and going from pause. Its figures carry a
  light outline or ring so they read on a dark sky. Its harness case plays the L8 journey against the built
  example. Its feature-map rows name their tests.
- **L19. The Site row** for it with its frame page, built as a preview, its tests green.
- **L20. Real screenshots**, inline in the pull requests: the join screen, Players from pause and the example, on
  the small phone, the tablet and the computer, upright and sideways.

## Unit 10b-o: online rooms with rollback

### What the player sees

A game writes the menu's buttons in its own screen files, with the new button conditions `can-multiplayer` and
`has-online`. A game is online when it has a `config/online.json` (kind `online`, one key: `"server"`, the room
server's address). Boards O1 to O7 above draw every screen.

One player per browser in this step. In online play Pause opens the Game menu over a game that keeps running. Game
speed is always 1 and a slow moment a game asks for is not applied.

### The rollback session (merged, #270 and #280)

`createRollbackSession` in `packages/core/src/features/rollback/` holds one game for one browser. It has no clock,
no timer and no network. Its driver calls `advance` once per loop step and hands it what arrived with `receive`. It
keeps the present state, which may rest on guesses; the real inputs per place and tick; a ring of Mementos; and the
confirmed inputs as runs, so a match is also a `Play`.

| Name (`rollback/numbers.ts`) | Value | Why |
|---|---|---|
| `inputDelayTicks` | 2 | a press takes effect two ticks later on every screen, so most lines never guess wrong |
| `mostRollbackTicks` | 12 (0.2 s) | the furthest the present may run ahead of the newest confirmed tick |
| `mementoCount` | 13 | `mostRollbackTicks + 1`; memory is 13 states, whatever the match's length |
| `hashEveryTicks` | 30 | every half second of confirmed play, each player sends that tick's hash |
| `mostCatchUpTicks` | 10 | ticks a frame after a wait or a resync, never a burst |
| `mostPlayTicks` | 36 000 | ten minutes, as a round keeps; past it the play says it is not whole |
| `driftTicks`, `skipEveryTicks` | 30, 10 | a session ahead of the slowest player for 30 ticks skips one step in ten |

A guess for a place with no real input yet is that place's last real input, held. A resimulated tick asks for its
sounds, buzzes, pop-ups and cues again, and the session hands the driver only what a tick did not ask for before.
`checkpoint()` saves nothing online. Leaving and coming back are inputs too: only the server says from which tick a
place is away (`gone`) and here again (`back`), and which ticks of a dropped player were idle (`idle`).

### The room (merged, #282, `@automataframework/rooms`)

| Entry | Runs in | Holds |
|---|---|---|
| `@automataframework/rooms/protocol` | anywhere | every message as a Zod schema with its type, the limits and the `RoomPort` type |
| `@automataframework/rooms/logic` | anywhere | the room's rules as a plain state machine, with an injected clock and dice |
| `@automataframework/rooms` | Node 24 | `startRoomServer({ port, now?, delayMs? })`: the Colyseus adapter over `logic`, and `/health` |
| `@automataframework/rooms/same-browser` | a browser | the same `logic` behind a `BroadcastChannel`, for a demo with no server |

The package never imports `@automataframework/core`. A type test in the shell holds the message's input shape
equal to core's `PlayerInput`.

**Messages, browser to server.**

| Message | Means |
|---|---|
| `make { least, most }` | make a room and take its first place |
| `join { code, token? }` | join a room; with the token, take back the place held for it |
| `ready` | turn Ready on or off, before a match |
| `inputs { from, list, at }` | this place's inputs for ticks `from` on, and the tick the sender is on |
| `hash { tick, hash }` | the hash of a confirmed tick |
| `memento { memento }` | the keeper's answer to `capture` |
| `leave` | give the place up at once |

**Messages, server to browser.**

| Message | Means |
|---|---|
| `refused { why }` | a `make` or `join` that did not get in |
| `room { code, place, token, places, count }` | the whole room, sent on every change. `places` is a list of `{ place, ready, connected }`. `count` is 3, 2, 1 or 0 for no count |
| `start { seed, here, most }` | the match starts; also sent to a browser that joins a match under way |
| `inputs`, `idle`, `gone`, `back` | another place's inputs and presence, each stamped with its place and ticks |
| `split { tick }` | two players' hashes differed at this tick |
| `capture` | sent to the keeper alone: answer with a `memento` at your confirmed tick |
| `resync { memento, inputs }` | restore this Memento and apply these inputs and presence changes in order |
| `ended { why }` | the match is over: `onlineCannotKeep` or `onlineTooFew` |

`capture` and `resync` are one path. It serves a player coming back, a player joining a match under way and a
split. The server asks the keeper, the lowest connected place with a running game, for its Memento. It sends that
with every input it relayed from that tick on to whoever needs it. It keeps the last 600 ticks of each place. The
browser restores it and catches up at no more than 10 ticks a frame. The split notice shows from `split` until the
browser's `resync` is applied. The keeper gets no `resync`, so its notice shows until its Memento is sent.

**What the merged rules do, which the screens must follow.**

- **An ending keeps the room.** `ended` clears the match, keeps the connected seats, sets them not ready and keeps
  the code. Every ending goes back to the room, never to the menu.
- **An ending drops whoever was away.** A seat that was not connected at `ended` is gone. Its token then gets
  `onlineCouldNotReturn`.
- **No hold before a match starts.** A disconnect in the lobby removes the seat at once. "Their place is kept for a
  minute" is true only in a match.
- **There is no `left` message.** `gone` is relayed for a player who chose to leave and for one who went quiet
  alike. The next `room` message tells them apart, and it also tells when the 60 s hold has run out.
- **Coming back uses the token.** Each `room` message carries the browser's own return token.
- **The trust boundary.** Every message is parsed by its schema and dropped if it does not fit: at most 16 actions
  down, sticks from -1 to 1, a tick no earlier than the place's last and no more than 600 ahead. At most 120
  messages a second from one browser, and three seconds over the limit closes that connection. Four players a
  room and 64 connections on the server. A room with nobody connected closes at once, and a room with no input for
  ten minutes closes. A resync Memento is at most 256 KB. The server keeps no game data and logs no address. The
  browser parses every server message with the same schemas, and one that does not fit is line trouble, never a
  crash.
- **What the server does not do.** It does not run the game or judge a player's inputs. Friends who share a code
  trust each other. The package's README says so.

**Two changes to `packages/rooms`, folded into O-1b.**

1. **`onlineTooManyTries` (call 6).** After five wrong codes in a minute from one connection, every `join` is
   refused until the minute is over, a right code included. Today the answer is `onlineNoRoom`, which is false for
   a right code. `refused.why` gains `onlineTooManyTries` and the cooldown answers with it. The protocol test for
   the sixth code expects the new reason.
2. **Guards on the same-browser adapter.** `sameBrowser`'s `close()` posts to its channel and then closes it, so a
   second `close()`, or a `send()` after it, throws. Both become safe: `close()` runs once and `send()` after it
   does nothing. `hostSameBrowser`'s stop function is safe to call twice. `REVIEW.md` asks this of every browser
   message adapter. `packages/rooms/tests/same-browser.test.ts` covers each.

### Notices come from the `room` message

During a match the shell compares each `room` message with the one before it. `gone` and `back` drive the game
only. This one rule covers a player who chose to leave and a hold that ran out, so a voluntary leave never flashes
"lost the line".

| A place, before | After | The others see |
|---|---|---|
| connected | there, `connected: false` | `onlineLostLine` |
| there, `connected: false` | connected | `onlineBack` |
| there, connected or not | absent | `onlineLeft` |
| absent | there | `onlineBack` (a drop-in) |

Before a match the places simply change and no notice shows.

### When things go wrong

| What happens | What the server does | What each player sees |
|---|---|---|
| The server is asleep or unreachable when a room is made or joined | nothing | `onlineWaking` while connecting, then after 10 s `onlineNoServer` with Try again |
| A wrong code, a full room, a room in play with no place free | refuses | `onlineNoRoom`, `onlineRoomFull`, `onlineRoomPlaying` |
| A sixth try within a minute of five wrong codes | refuses every join for the rest of the minute | `onlineTooManyTries` |
| A room in play with a place free | lets the join in as a drop-in | no dialog: `start`, then a `resync` |
| A player's line drops in the lobby | removes the seat at once | the place is open again; no notice |
| A slow player: the session waits | relays as usual | nothing for half a second, then `onlineWaitingFor` until play moves |
| No input from a place for 3 s in a match | `idle` then `gone`; keeps the place for 60 s | the others: `onlineLostLine`, and play goes on without that figure. The dropped browser: `onlineYouLostLine`, retrying with its token at 1, 2, 4, 8 s |
| The dropped player returns within 60 s | `back` at a tick a little ahead, and a resync to them | `onlineBack`; their figure returns |
| They do not return in 60 s | frees the place | `onlineLeft`. The dropped browser: `onlineCouldNotReturn` |
| A player picks Leave room in a match | `gone`, and frees the place at once | `onlineLeft` |
| Fewer than `least` are left | holds the match for 60 s, then `ended` | `onlineWaitingFor`, then `onlineTooFew` and back to the room |
| Two players' hashes differ for one tick | `split`, then a resync from the keeper to everyone else | `onlineSplit`, then `onlineTogether`; the console, and `?debug`, name the tick and both hashes |
| A third split in one match | `ended` | `onlineCannotKeep` and back to the room |
| A token comes back after its place was freed or the match ended | refuses | `onlineCouldNotReturn` |
| The room closes or the server stops | the connection ends | `onlineCouldNotReturn` after the retries |

**"Could not get back in."** The dialog names the code and its main answer is Join a room. That answer sends
`join { code, token }` for the same code at once. If the server refuses the token, the shell sends `join { code }`
once more as a new player. Nobody types the code twice. A match in play with a free place lets them drop in. A
refusal after that shows its own dialog.

### Hosting, written down and not run

The Examples repo gains `servers/rooms/`: a `main.ts` that calls `startRoomServer`, a `Dockerfile` (the pinned
`node:24-slim` image, production packages only, a non-root user) and a `fly.toml` that matches the previous room
hosting setup where it can: one smallest shared machine with 256 MB, stopped when nobody is connected and started
by the first connection, no machine kept running, no volume, no secret, a `/health` check. The owner's cap on that
setup stands (stop and report past 5 dollars a month, 2026-12-01 16:49 UTC).

**No unit in this spec deploys.** Deploying is its own unit, O-deploy, lane 3, started only on the owner's explicit
yes. `tests/no-deploy.test.ts` already fails in Framework if a workflow or a script names a deploy of the room
server. Until O-deploy, the example on the Site plays through the same-browser stand-in.

### Acceptance criteria, 10b-o

Core, merged in #270 and #280:

- **O1. A state put back hashes the same.** The order of a game's things is the order they were made in, whatever
  ids the entity store reuses (`packages/core/tests/features/world/order.test.ts`).
- **O2. Every game survives a restore** (`packages/core/tests/features/rollback/parity.test.ts`). The Examples
  harness runs it on every core example in O-2.
- **O3. Peers agree.** 200 seeded networks, 2 to 4 sessions: the same confirmed hash at every multiple of 30,
  the same `Play` byte for byte, at least one rollback, never more than 13 states in a ring
  (`packages/core/tests/features/rollback/session.test.ts`).
- **O4. The bounds hold.** A session stops exactly 12 ticks past the confirmed tick and never catches up more
  than 10 ticks a frame (`session.test.ts`).
- **O5. Gone, back and resync** (`session.test.ts`).
- **O6. Nothing twice** (`packages/core/tests/features/rollback/effects.test.ts`).

The room package, merged in #282:

- **O8. The rules, with no socket** (`packages/rooms/tests/logic.test.ts`).
- **O9. The boundary** (`packages/rooms/tests/protocol.test.ts`). O-1b changes its sixth-code case to expect
  `onlineTooManyTries`, and adds that a right code works again once the minute is over.
- **O10. The real server, on this machine** (`packages/rooms/tests/server.test.ts`). No test reaches any other
  host.

Shell and journeys, unit O-1b:

- **O7. The frame budget.** Online, a loop step may take 4 ms at most on the computer profile with a full 12-tick
  resimulation of the test game, measured in a journey and printed. The same number is read on the owner's
  tablet in the walk, since emulation cannot stand for a device.
- **O11. Two browsers, one match** (`packages/shell/tests/journeys/online.spec.ts`, computer profile, and the
  lobby steps also on the small phone and the tablet). The spec starts the room server on a free local port with
  `delayMs: 100`, opens two browser contexts on the built test game and feeds each a fixed list of inputs by tick:
  1. A makes a room and its code shows. Copy puts the code on the clipboard. B pastes it into the letter grid.
     Both ready; the count runs; both play.
  2. After 600 ticks both pages report the same confirmed tick and hash, at least one rollback each, and the
     figures moved, read at two times.
  3. B's state is nudged through the test API. Both show `onlineSplit` with no close button, then
     `onlineTogether`, and their next hashes agree.
  4. B's connection is cut for 5 s. A shows `onlineLostLine` and plays on; B shows `onlineYouLostLine`; B
     returns; A shows `onlineBack`; their next hashes agree.
  5. B picks Leave room. A shows `onlineLeft` and never `onlineLostLine`.
  6. B joins again and its line is cut for 60 s (the server's clock is the test's): A shows `onlineLostLine`,
     then `onlineLeft`. With `least` 2 the match ends: A shows `onlineTooFew`, and OK lands on the room with A
     alone, not ready, the code unchanged.
  7. B's token comes back after the ending: B shows `onlineCouldNotReturn`, and its Join a room answer lands in
     the room with no code typed.
  8. Each page's `Play` is read out and replayed in Node: `same` is true and the two files are equal.

  The spec asserts only on confirmed ticks, hashes and words shown, never on how many rollbacks there were
  beyond "at least one", so it cannot flake on timing.
- **O12. Words.** Every `online*` message is in all six languages, and each is shot whole inside the small phone's
  box at Bigger text in its longest language. Six wrong codes show `onlineTooManyTries`.
- **O13. One-player and local games see nothing.** A game with no `online` file never loads `@colyseus/sdk` and
  shows no room rows. A game with `most` 1 shows neither menu button.
- **O14. No spend.** `tests/no-deploy.test.ts` in Framework and its twin in Examples: no workflow and no package
  script names a deploy of the room server. `servers/rooms/fly.toml` keeps no machine running, stops when idle and
  names the smallest machine.
- **O15. Beside the mockup**, as L15, for the menu, the room, Join a room, every notice and both rooms after an
  ending. The room code and the heading move under 0.5 px across the room's live states.
- **O19. The same-browser adapter is safe to close twice** and to send on after closing
  (`packages/rooms/tests/same-browser.test.ts`).

Examples and Site:

- **O16. The example "Play online"** (`examples/core/play-online/`) shows only this unit. On the Site it is two
  frames of the same game joined by the same-browser stand-in: the visitor makes a room in one and joins in the
  other. Outside the game it has Slow line (none, 100 ms, 250 ms), Cut the line and Break the match, so rollback,
  coming back and a split can each be seen. Its figures carry a light outline or ring. Its harness case plays
  O11's steps 1 to 4 against the built example.
- **O17. The Site row** for it, built as a preview, tests green. On a phone it shows one window with the Window 1
  / Window 2 switch. On a computer its two frames are 360 px tall.
- **O18. Real screenshots**, inline: the menu, the room's states, each notice and the example, on the small phone,
  the tablet and the computer, upright and sideways.

## The words

English, Spanish and Portuguese as the mockup drew them, with the changes the owner approved. Japanese, Korean and
Chinese are written in the build. New Spanish and Portuguese words are drafts and need a native read before they
merge. Names may change in the plan.

### Join, Players and Controls (L-1b)

| Name | English | Spanish | Portuguese |
|---|---|---|---|
| `whoIsPlaying` | Who is playing? | ¿Quién juega? | Quem vai jogar? |
| `needPlayers` | Needs {n} players to start | Hacen falta {n} jugadores para empezar | Precisa de {n} jogadores para começar |
| `readyCount` | {a} of {b} ready | Todo listo: {a} de {b} | Tudo pronto: {a} de {b} |
| `startingIn` | Starting in {n} | Empieza en {n} | Começa em {n} |
| `tapToJoin` | Tap to join | Toca para unirte | Toque para entrar |
| `joinOtherWay` | Connect a gamepad or press a key to join | Conecta un mando o pulsa una tecla para unirte | Conecte um controle ou aperte uma tecla para entrar |
| `readyAsk` | Ready? | ¿Todo listo? | Tudo pronto? |
| `ready` | Ready | Todo listo | Tudo pronto |
| `holdToLeave` | Hold to leave | Mantén para salir | Segure para sair |
| `leaving` | Leaving… | Saliendo… | Saindo… |
| `gameFull` | The game is full. | La partida está completa. | O jogo está cheio. |
| `padN` | Gamepad {n} | Mando {n} | Controle {n} |
| `keysN` | Keys {n} | Teclas {n} | Teclas {n} |
| `players` | Players | Jugadores | Jogadores |
| `nPlaying` | {n} playing | {n} jugando | {n} jogando |
| `tooFewPlayers` | Too few players | Faltan jugadores | Faltam jogadores |
| `unplugged` | Unplugged | Desconectado | Desconectado |
| `padUnplugged` | {player}: the gamepad came unplugged | {player}: el mando se desconectó | {player}: o controle foi desconectado |
| `takeOver` | Take over | Ocupar | Assumir |
| `resumeWithout` | Resume without {player} | Seguir sin {player} | Voltar sem {player} |
| `savedPlace` | Saved | Guardado | Salvo |
| `take` | Take it | Ocupar | Assumir |
| `sitsOut` | Sits out | No juega | Fica de fora |
| `keyIsPlayers` | That key is {player}'s. | Esa tecla ya la tiene {player}. | Essa tecla já é de {player}. |

`padGone` changes in English only, from "controller" to "gamepad".

### Menu and room (O-1b)

| Name | English | Spanish | Portuguese |
|---|---|---|---|
| `singlePlayer` | Single player | Un jugador | Um jogador |
| `multiplayer` | Multiplayer | Multijugador | Multijogador |
| `playTogether` | Play together | Jugar juntos | Jogar juntos |
| `playTogetherSays` | Up to {n} players on this device | Hasta {n} jugadores en este dispositivo | Até {n} jogadores neste dispositivo |
| `makeRoom` | Make a room | Crear una sala | Criar uma sala |
| `joinRoom` | Join a room | Unirse a una sala | Entrar em uma sala |
| `roomSays` | Each on their own device, with a room code | Cada quien en su dispositivo, con un código | Cada um no seu dispositivo, com um código |
| `roomCode` | Room code | Código de la sala | Código da sala |
| `copy`, `copied` | Copy, Copied | Copiar, Copiado | Copiar, Copiado |
| `paste` | Paste | Pegar | Colar |
| `share` | Share | Compartir | Compartilhar |
| `you` | You | Tú | Você |
| `open` | Open | Libre | Livre |
| `notReady` | Not ready | Aún no | Ainda não |
| `waitingPlayers` | Waiting for players… | Esperando jugadores… | Esperando jogadores… |
| `takeReadyBack` | Take Ready back | Quitar «Todo listo» | Tirar «Tudo pronto» |
| `leaveRoom` | Leave room | Salir de la sala | Sair da sala |
| `gameMenu` | Game menu | Menú del juego | Menu do jogo |
| `matchGoesOn` | The match keeps going. | La partida sigue. | A partida continua. |
| `backToGame` | Back to the game | Volver al juego | Voltar ao jogo |
| `lostLineShort` | Lost the line | Sin conexión | Sem conexão |

### Online notices (O-1b)

| Name | English |
|---|---|
| `onlineWaking` | Waking the room server. This can take a few seconds. |
| `onlineNoServer` | Could not reach the room server. Check your connection and try again. |
| `onlineNoRoom` | No room has that code. Check it and try again. |
| `onlineTooManyTries` | Too many tries. Wait a minute. |
| `onlineRoomFull` | That room is full. |
| `onlineRoomPlaying` | That room has started. You can join when a place is free. |
| `onlineWaitingFor` | Waiting for {player}… |
| `onlineLostLine` | {player} lost the line. Their place is kept for a minute. |
| `onlineYouLostLine` | You lost the line. Trying again… |
| `onlineBack` | {player} is back. |
| `onlineCouldNotReturn` | Could not get back in. Your place was given up or the match ended while you were away. Join room {code} again. |
| `onlineSplit` | The players' games no longer match. Putting everyone back together… |
| `onlineTogether` | Everyone is back together. |
| `onlineCannotKeep` | This game could not keep everyone together, so the match has ended. |
| `onlineTooFew` | Not enough players are left, so the match has ended. |
| `onlineLeft` | {player} left the room. |

## Packages, features and line budgets

Counted at `main` ef4dfd13 with `bun scripts/check-line-budgets.ts`. A part that would pass its budget is split,
never raised (owner, 2026-12-09 14:23 UTC).

Merged parts: `core/input` is 674 of 750, `core/world` 176 of 250, `core/rest` 1898 of 2100 and `rooms` 569 of 800.
O-1b's two changes to `packages/rooms` add about 15 lines.

Shell: new feature folders, each added to the layer list of `architecture.test.ts` and to `tests/parts.ts` in the
same pull request.

| Part (new) | Unit | Holds | Budget |
|---|---|---|---|
| `player-chip` | L-1b | the mark, colour and "Player N" chip the strip, the pop-ups, the HUD and the places use | 80 |
| `seats` | L-1b | which device holds which place; the join rules as a pure machine | 200 |
| `join` | L-1b | the place cards, the join screen and Players from pause | 300 |
| `online-port` | O-1b | `RoomPort`'s Colyseus adapter, loaded only with an `online` file | 200 |
| `online-play` | O-1b | drives the rollback session from the loop; the notices from the `room` message | 300 |
| `lobby` | O-1b | the room, Join a room, the letter grid, Copy, Paste and Share | 350 |

Existing parts these units touch that are at or near their budget, each to be split in the plan with its measured
count: `look` 550 of 550 (four colours and marks, the merge by index), `banner` 520 of 520 and `strip` 97 of 100
(the chip's place), `play` 350 of 350 (the session's players and seats), `navigate` 450 of 450 (the unplugged
gamepad, the new events), `screens` 600 of 600, `controls` 397 of 400 (a drop-down per player, the fixed status
slot), `root` 348 of 350, `start` 698 of 700, `base` 574 of 600 (the flow's `players`, the `online` kind, the
button conditions), `hud` 185 of 200. `tools` (1824 of 3000) takes the new `check` rules whole. The starter is not
changed.

New browser tests are added to the `tablet` and `computer` lists in `playwright.config.ts`, which name every
journey.

## Units

| Unit | Repo, lane | Waits on | Output | Checks | Status |
|---|---|---|---|---|---|
| M-L, M-O | mockup, design lane | this spec | boards L1 to L7 and O1 to O7, the owner's yes | the owner's word | approved 2026-12-18 |
| L-1a | Framework, lane 2: core | nothing | seats, away, `here`, joined and left | L1 to L5 | merged, #279 |
| L-1b | Framework, lane 2: shell and tools | this spec merged | the flow's players, join, Players, chip, colours, controls, Continue, the theme checks | L6 to L17 | merged, #285, #286 and #288 |
| L-2 | Examples, lane 2 | L-1b merged and its preview packages published | "Play together", harness case, feature map | L18, L20 | merged, Examples #118 |
| L-3 | Site, lane 2 | L-2 merged | the row and its frame | L19, L20 | merged, Site #197 |
| O-1a core | Framework, lane 2: core | nothing | the order fix, the rollback session | O1 to O6 | merged, #270 and #280 |
| O-1a rooms | Framework, lane 2: `packages/rooms` | nothing | the room package | O8 to O10 | merged, #282 |
| O-1b | Framework, lane 2: shell and `packages/rooms` | L-1b merged | the menu, room, online play, notices, words, `onlineTooManyTries`, the same-browser guards | O7, O9, O11 to O15, O19 | merged, #287, #289, #290 and #291. Preview `0.0.1-preview.275.sha-b49eed5` published for all seven packages, including `@automataframework/rooms` |
| O-2 | Examples, lane 2 | O-1b merged and published | "Play online", `servers/rooms/`, harness case, feature map | O2 on every core example, O14, O16, O18 | merged in Examples #119, #120 (controls frame for `script-src 'none'`) and #121 (Node 24 rollback parity workers) |
| O-3 | Site, lane 2 | O-2 merged | the row, its two frames and the phone switch | O17, O18 | merged in Site #198 at `3df600a`. The owner’s physical-device check passed. |
| O-deploy | Examples, lane 3 | O-2 merged **and the owner's explicit yes** | the room server deployed, the example's `online.json` pointing at it | not part of this spec's done | skipped by the owner on 2026-12-19. The Site keeps the same-browser demo. |

Each unit ends with the feature map, the READMEs of the packages it changed, and the roadmap and queue rows brought
up to date. 10b is done when L-1b to L-3 and O-1b to O-3 are merged and the owner has approved their real
screenshots.

## Exact verification commands

Framework, from the repository root (Node 24, pnpm 10, Bun):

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

L-1b, the tests this unit adds:

```sh
bun test --isolate packages/shell/tests/features/seats/seats.test.ts
bun test --isolate packages/shell/tests/features/flow packages/shell/tests/features/theme
bun test --isolate packages/tools/tests/features/check packages/tools/tests/features/commands/plays.test.ts
pnpm test:browser packages/shell/tests/journeys/join.spec.ts packages/shell/tests/journeys/join-controls.spec.ts
```

O-1b, the tests this unit adds or changes:

```sh
bun test --isolate packages/rooms/tests
bun test --isolate tests/no-deploy.test.ts
pnpm test:browser packages/shell/tests/journeys/online.spec.ts
```

Played by hand, both units: build the test game and the starter into an empty folder, serve that folder locally,
and play the change. For O-1b start the room server on this machine and open two browser windows on the test game.

```sh
node scripts/preview.ts build "$(mktemp -d)"
node packages/rooms/src/serve.ts
```

Examples and Site run their own roots' checks as their `AGENTS.md` files list them. A check that could not run is
reported as not run, never as passed.

## Boundaries (not in this step)

- Split screen: it waits on the 2D and 3D cameras.
- More than one player in one browser while online, and spectators.
- More than one touch player on one screen.
- Join links (`?room=XXXX`): a follow-up to O-1b.
- Step 10a's action hints for each player: they stay the first player's.
- Catching a cheat; accounts, names, chat, friends lists, matchmaking with strangers.
- Saving or loading in an online match; a replay viewer for an online match.
- The starter: it stays a game for one player.
- Deploying the room server, a second machine or region, and any other spend.

## Calls made in writing (the owner may overrule any)

1. **Players are said in the flow file** (`least`, `most`): it is the file that already says which screen comes
   after New game.
2. **One input per device on the join screen** (press, press again, hold to leave) and a count that starts the
   game: the same on touch, gamepad and keys, so touch has no extra step.
3. **Key changes follow the key set and gamepad changes follow the place**, so no stored setting changes shape.
4. **Who is playing is an input** (`away`), not a list the shell edits.
5. **The server is a framework package**, not Examples code. Examples keeps only the hosting files.
6. **A Memento for every tick of the last 13**: when guesses hold, which is most ticks, nothing is simulated twice.
7. **The numbers**: delay 2, rollback 12, hash every 30.
8. **A quiet player is dropped after 3 s and the game goes on**, with their place kept for 60 s.
9. **After a split, the lowest connected place's state is the truth**, and a third split ends the match.
10. **Online: one player per browser, speed 1, no saves, and the menu does not stop the match.**
11. **The Site's online example runs through a same-browser stand-in** until the owner says yes to a deploy.
12. **The order of a game's things is the order they were made in** (O1).
13. **The touch hint lasts three seconds** and sits in the status line. The owner asked for a brief hint that
    blocks nothing; the length is this spec's.
14. **"Too few players" replaces the mockup's longer "Needs {n} players to go on"**, as call 2 words it.
15. **A drop-in shows `onlineBack`.** A new player who joins a match under way is announced with the same words as
    one who returns.
16. **The dark-theme rule is one rule for every theme**: each player colour against the theme's own page and
    button colours. The shell's light look passes it as L9.
17. **A saved place's seat is kept beside the save**, outside the hashed state, so Continue can match a device
    without moving any hash.

## Risks

- **The golden pictures move** wherever the red or green palette draws Player 2. The owner approved the change;
  each moved picture is named in L-1b's pull request.
- **A two-colour theme changes at Players 3 and 4.** After the merge by index it keeps its own first two colours
  and gains the shell's third and fourth. `automata check` warns, so a maker sees it before a player does.
- **New Spanish and Portuguese words are drafts.** "Quitar «Todo listo»" is longer than the word it replaces. L15
  and O15 fail if it leaves its button, and a native read may shorten it.
- **Colyseus's client calls** are named from the room package's README. O-1b's first task reads the pinned SDK's
  documentation and checks its version against the registry.
- **A game that keeps something its rules read outside its state** cannot be rolled back. O2 finds it in every
  game the repos hold. The room package's README says the rule for games to come.
- **Four gamepads in a browser test** rest on the journeys' stand-in. Real gamepads are tried in the owner's
  walk, with a screen reader and real devices, none of which the mockup's checks covered.
