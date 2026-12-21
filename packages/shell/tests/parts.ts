// The shell's parts: its feature folders grouped into named parts, each with its own line budget. Both the
// architecture test and `scripts/check-line-budgets.ts` read this table, so it is the one place the grouping lives.
//
// Two rules keep it true:
// - A new feature folder is added to the layer list in `architecture.test.ts` and to one part here, in the same pull
//   request; the architecture test fails until both agree.
// - A part that would pass its budget is the owner's call, asked as a card that names the part. Never move lines to a
//   part with room that they do not belong to.
//
// `lib/` (two type files) and anything else in `src` outside a feature folder is counted in the last part, `start`,
// although every part may use `lib/`.

/** A separate style budget splits standalone CSS from a part without moving it away from the feature.
 * One part of the shell: a run of neighbouring features in the layer list, with its own line budget. */
export type Part = { name: string; budget: number; styleBudget?: number; features: string[] }

/** The shell's parts, lowest first. A part uses only itself and the parts before it. */
export const parts: Part[] = [
  // Split for step 8 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not ask me"): the
  // Game speed setting and the drop-down row took `base` to 803 of 800, so the settings are a part of their own.
  { name: 'setting-names', budget: 50, features: ['setting-names'] },
  { name: 'formats', budget: 450, features: ['formats'] },
  { name: 'game-formats', budget: 200, features: ['game-formats'] },
  { name: 'base', budget: 300, features: ['words', 'bus'] },
  { name: 'pause-holders', budget: 60, features: ['pause-holders'] },
  { name: 'online-port', budget: 200, features: ['online-port'] },
  { name: 'online-play', budget: 300, features: ['online-play'] },
  { name: 'settings', budget: 400, features: ['settings'] },
  { name: 'motion-port', budget: 40, features: ['motion-port'] },
  { name: 'seats', budget: 200, features: ['seats'] },
  { name: 'player-chip', budget: 80, features: ['player-chip'] },
  { name: 'look', budget: 550, features: ['theme'] },
  { name: 'signal-colours', budget: 80, features: ['signal-colours'] },
  // New for step 10c (spec "The shell's parts"): the one safe box every part a player reads or presses sits in.
  { name: 'safe-box', budget: 100, features: ['safe-box'] },
  { name: 'edge-pointer', budget: 80, features: ['edge-pointer'] },
  // Split out of `touch-places` for the arc's bigger sizes (split, never raise): the drawn layouts per box and size.
  { name: 'touch-arcs', budget: 100, features: ['touch-arcs'] },
  // New for step 10c (spec "The shell's parts"): where the touch controls sit, measured from the safe box's corners,
  // moved out of `touch`, which would not hold the change. Low in the list, so `access`'s "Help with buttons" may use it.
  { name: 'touch-places', budget: 200, features: ['touch-places'] },
  { name: 'hint-row', budget: 50, features: ['hint-row'] },
  // Split out of `touch` for step 10c (critic C's I1; "if it goes over budget split it", owner 2026-12-09 14:23 UTC):
  // where a control the editor moves is kept, so it is drawn under the finger when the layout is shown smaller.
  { name: 'touch-drop', budget: 100, features: ['touch-drop'] },
  { name: 'page', budget: 550, features: ['graphics', 'page', 'top-bar'] },
  { name: 'press-to-start', budget: 80, features: ['press-to-start'] },
  { name: 'turn', budget: 150, features: ['turn'] },
  { name: 'turn-card', budget: 150, features: ['turn-card'] },
  { name: 'input', budget: 600, features: ['remap', 'device'] },
  { name: 'rumble', budget: 100, features: ['rumble'] },
  // Split out of `page` for step 6's sound (owner card D2, 2026-12-09 02:22 UTC).
  { name: 'sound', budget: 200, features: ['sound'] },
  { name: 'mixdown', budget: 120, features: ['mixdown'] },
  // Split out of `screens` for step 8 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do
  // not ask me"): the drop-downs took `screens` to 631 of 600, so the rules for which rows show are a part of their own.
  { name: 'shows', budget: 100, features: ['shows'] },
  { name: 'hud-show', budget: 120, features: ['hud-show'] },
  { name: 'shown-frame', budget: 100, features: ['shown-frame'] },
  { name: 'film-layer', budget: 220, features: ['film-layer'] },
  { name: 'frame-copy', budget: 100, features: ['frame-copy'] },
  { name: 'speech', budget: 100, features: ['speech'] },
  { name: 'access', budget: 450, features: ['access'] },
  { name: 'feel', budget: 150, features: ['feel'] },
  { name: 'level-fade', budget: 80, features: ['level-fade'] },
  { name: 'signpost', budget: 150, features: ['signpost'] },
  { name: 'touch-aside', budget: 80, features: ['touch-aside'] },
  // Short lists in screens and dialogs share the same scroll bar.
  { name: 'scroll-bar', budget: 100, features: ['scroll-bar'] },
  // 1200 -> 1210 for step 6's notice at the bottom middle (owner card, 2026-12-09 04:35 UTC); 1210 -> 1228 for the
  // notice beside a screen that needs the whole short box (Gauntlet E2, owner's overnight go, 2026-12-09 04:55 UTC).
  // Split for step 7 (owner card D8, 2026-12-09 05:09 UTC): 1210 -> 750 and a new part `banner` (550); the 18 lines
  // raised after the card stay with `pieces`, where they were spent.
  // Split for step 8 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not ask me"): 768
  // -> `pieces` 450 (398 used) and a new part `host` 450 (369 used), for the host's replay members and the HUD's cross.
  // Split for step 9 (spec "The shell's parts"): the loading screen and its tip are a part of their own above `pieces`.
  // Split out of `pieces` for step 10a's notice page (owner, 2026-12-09 14:23 UTC: split, never raise): the modals'
  // priority stack and the dialog's full-screen look took `pieces` to 467 of 450, so the stack is a part of its own.
  { name: 'position-dots', budget: 60, features: ['position-dots'] },
  { name: 'modals', budget: 100, features: ['modals'] },
  { name: 'progress', budget: 50, features: ['progress'] },
  { name: 'notice-room', budget: 100, features: ['notice-room'] },
  { name: 'notices', budget: 180, features: ['notices'] },
  { name: 'pieces', budget: 450, features: ['parts', 'error'] },
  { name: 'loading-art', budget: 80, features: ['loading-art'] },
  { name: 'loading', budget: 120, features: ['loading'] },
  { name: 'local-input', budget: 200, features: ['local-input'] },
  { name: 'room-session', budget: 200, features: ['room-session'] },
  { name: 'host', budget: 450, features: ['host', 'frame-counter'] },
  { name: 'startup', budget: 250, features: ['startup'] },
  // Split out of `host` for step 10a (owner, 2026-12-09 14:23 UTC: split, never raise): the HUD's count of pictures and
  // its time and number words took `host` past 450, so the HUD is a part of its own, and its count (what a count shows
  // and its pictures) one below it.
  { name: 'hud-count', budget: 100, features: ['hud-count'] },
  { name: 'clear-row', budget: 100, features: ['clear-row'] },
  { name: 'hud-bar', budget: 120, styleBudget: 30, features: ['hud-bar'] },
  { name: 'hit-marks', budget: 120, features: ['hit-marks'] },
  { name: 'ring-room', budget: 120, features: ['ring-room'] },
  { name: 'ring-wings', budget: 120, features: ['ring-wings'] },
  { name: 'ring-fit', budget: 120, features: ['ring-fit'] },
  { name: 'ring-layout', budget: 120, features: ['ring-layout'] },
  { name: 'sound-badge', budget: 120, features: ['sound-badge'] },
  { name: 'heard-sounds', budget: 100, features: ['heard-sounds'] },
  { name: 'sound-marks', budget: 120, features: ['sound-marks'] },
  { name: 'goal-marks', budget: 150, features: ['goal-marks'] },

  { name: 'hud-slots', budget: 60, features: ['hud-slots'] },
  { name: 'hud-words', budget: 80, features: ['hud-words'] },
  { name: 'notice-lane', budget: 150, features: ['notice-lane'] },
  { name: 'hud-values', budget: 80, features: ['hud-values'] },
  { name: 'select-button', budget: 100, features: ['select-button'] },
  { name: 'hud', budget: 200, features: ['hud'] },
  // New for step 9 (spec "The shell's parts"): a changed content file taken live (the plugin and the game's port).
  { name: 'live', budget: 200, features: ['live'] },
  // Split from `live` (owner, 2026-12-09 14:23 UTC: split, never raise): the page's dev-only card for a mistake, with
  // its words in the six languages, came to about 300 lines with the plugin; the card is a part of its own.
  // Split out of `live-card` for the design round's I2 (the owner's word of 2026-12-09 14:23 UTC, split, never raise):
  // the card was 245 of 250 before it learned to sit above the picture, so where it sits is a part of its own.
  { name: 'card-place', budget: 60, features: ['card-place'] },
  { name: 'live-card', budget: 250, features: ['live-card'] },
  // 550 -> 575 for step 7's floating hint bar under "Tap to try" (owner card, 2026-12-09 14:05 UTC).
  // Split for step 8 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not ask me"): 573
  // of 575 before the replay's hints and the focus's hint, so the strip's opener is a part of its own above it: 575 ->
  // `banner` 520 and `strip` 100.
  { name: 'pad-pictures', budget: 100, features: ['pad-pictures'] },
  { name: 'banner-hints', budget: 160, features: ['banner-hints'] },
  { name: 'hint-pages', budget: 100, features: ['hint-pages'] },
  { name: 'banner', budget: 520, features: ['controls-banner'] },
  { name: 'strip', budget: 100, features: ['strip'] },
  // New for step 10a (spec "Line budgets"): the buttons for a thing you can use, by the thumb. Split before it landed
  // (the owner's word of 2026-12-09 14:23 UTC, split, never raise): the drawing came to 553 of 250, so where the
  // buttons sit, what the list means (with a tap's presses) and how a face, a ring and a marker look are parts of
  // their own below it.
  { name: 'hint-place', budget: 200, features: ['hint-place'] },
  { name: 'hint-hold', budget: 100, features: ['hint-hold'] },
  { name: 'hint-list', budget: 150, features: ['hint-list'] },
  { name: 'hint-markers', budget: 100, features: ['hint-markers'] },
  { name: 'hint-look', budget: 200, features: ['hint-look'] },
  { name: 'hint-button', budget: 150, features: ['hint-button'] },
  { name: 'hints', budget: 250, features: ['action-hints'] },
  // New for step 7 (owner card D3, 2026-12-09 05:04 UTC): the language a player picks, its words and its letters.
  // The letters, split out of `languages` (200 -> two parts of 200; the fetching of words and fonts measured 311 lines
  // with the question): the coordinator's call under the owner's overnight go, 2026-12-09 11:23 UTC.
  { name: 'letters', budget: 200, features: ['letters'] },
  { name: 'languages', budget: 200, features: ['languages'] },
  // `touch` and `controls` were one part (700), split for step 6's touch (owner card D2, 2026-12-09 02:22 UTC).
  // 450 -> 460: the controls' places come from their own box's height, not the page's (owner's overnight go, 2026-12-09).
  { name: 'floating-stick', budget: 50, features: ['floating-stick'] },
  { name: 'touch', budget: 460, features: ['touch-controls'] },
  { name: 'capture', budget: 200, features: ['capture'] },
  { name: 'controls', budget: 400, styleBudget: 140, features: ['controls-screen'] },
  { name: 'player-controls', budget: 160, features: ['player-controls'] },
  // Split out of `pieces`, `flow` and `start` for step 5's saves (owner card D4, 2026-12-08 19:41 UTC).
  // Split out of `saves` for step 10 (owner, 2026-12-09 14:23 UTC: "if it goes over budget split it"): the save's
  // picture is taken by play and drawn by the cards, and it imports nothing of the shell.
  { name: 'save-picture', budget: 100, features: ['save-picture'] },
  { name: 'saves', budget: 350, styleBudget: 65, features: ['saves-screen'] },
  // New for step 8 (D3, taken under the owner's overnight go, 2026-12-09): the drop-downs and a round's replay.
  { name: 'fold', budget: 150, features: ['fold'] },
  { name: 'replay', budget: 250, features: ['replay'] },
  // New for step 8's saved video and picture (criterion 11a, owner 2026-12-09 16:14 to 17:07 UTC): a part of its own
  // rather than room taken from `replay`, which was 241 of 250.
  { name: 'save-choice', budget: 60, features: ['save-choice'] },
  { name: 'save-buttons', budget: 60, features: ['save-buttons'] },
  { name: 'film', budget: 300, features: ['film'] },
  { name: 'row-notes', budget: 60, features: ['row-notes'] },
  // `screens` (850) split for step 8 (D3, taken under the owner's overnight go, 2026-12-09): `screens` 600 and a new
  // part `root` 350, which holds `Shell.svelte`, the frame around every screen.
  { name: 'slider', budget: 100, features: ['slider'] },
  { name: 'join', budget: 300, features: ['join'] },
  { name: 'lobby', budget: 350, styleBudget: 260, features: ['lobby'] },
  { name: 'focus-moves', budget: 80, features: ['focus-moves'] },
  { name: 'credits', budget: 150, features: ['credits'] },
  { name: 'resume-count', budget: 100, features: ['resume-count'] },
  { name: 'access-rows', budget: 80, features: ['access-rows'] },
  { name: 'subtitle-room', budget: 80, features: ['subtitle-room'] },
  { name: 'subtitles', budget: 150, features: ['subtitles'] },
  { name: 'screens', budget: 600, styleBudget: 1260, features: ['screens'] },
  { name: 'tab-strip', budget: 100, features: ['tab-strip'] },
  { name: 'select-stack', budget: 80, features: ['select-stack'] },
  { name: 'select-menu', budget: 200, features: ['select-menu'] },
  { name: 'extension-overlays', budget: 60, features: ['extension-overlays'] },
  { name: 'dialogue-box', budget: 220, features: ['dialogue-box'] },
  { name: 'story-overlays', budget: 60, features: ['story-overlays'] },
  { name: 'play-overlays', budget: 80, features: ['play-overlays'] },
  { name: 'root-input', budget: 250, features: ['root-input'] },
  { name: 'root', budget: 350, features: ['root'] },
  { name: 'flow', budget: 300, features: ['flow', 'next-episode'] },
  // `play` (650) split in two for step 7 (owner card D3, 2026-12-09 05:04 UTC).
  // Split for step 8 (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not ask me"):
  // `play` was 321 of 350 before step 8's game speed and round, so the speed a step runs at (`speedOf`) is a part of
  // its own below it.
  { name: 'plus-offer', budget: 80, features: ['plus-offer'] },
  { name: 'speed', budget: 100, features: ['speed'] },
  // Split for step 8 (the same word of the owner): the round kept for a replay, and its port, did not fit in `play`.
  { name: 'round', budget: 150, features: ['round'] },
  // New for step 9 (spec "The shell's parts"): the menu's likely pick made ready before the press.
  { name: 'preload', budget: 100, features: ['preload'] },
  // Split out of `play` for step 9 (the owner's word of 2026-12-09 14:23 UTC, split, never raise): `play` was 350 of
  // 350 before the reload run and the ready pick, so the pointer's reading is a part of its own.
  { name: 'look-drag', budget: 100, features: ['look-drag'] },
  { name: 'pointer', budget: 100, features: ['pointer'] },
  { name: 'play-input', budget: 80, features: ['play-input'] },
  { name: 'retry-point', budget: 80, features: ['retry-point'] },
  { name: 'episode-run', budget: 100, features: ['episode-run'] },
  { name: 'play', budget: 350, features: ['play'] },
  // Split out of `navigate` for step 10 (as above): the shell's own question, asked before a load, a save over, a
  // delete, a leave and a damaged save's earlier one.
  { name: 'ask-first', budget: 100, features: ['ask-first'] },
  // Split out of `navigate` for 10c-strip's merge (the same word): which part a newly drawn screen focuses.
  { name: 'screen-focus', budget: 50, features: ['screen-focus'] },
  { name: 'navigation-options', budget: 100, features: ['navigation-options'] },
  { name: 'room-navigation', budget: 150, features: ['room-navigation'] },
  { name: 'navigate', budget: 450, features: ['navigate'] },
  { name: 'wheel-input', budget: 80, features: ['wheel-input'] },
  { name: 'story-port', budget: 100, features: ['story-port'] },
  { name: 'game-port', budget: 120, features: ['game-port'] },
  // Split for step 8's debug window (owner, 2026-12-09 14:23 UTC: "Everywhere, if it goes over budget split it, do not
  // ask me"): the window's frame and where it sits are a part of their own below it.
  { name: 'debug-frame', budget: 150, features: ['debug-frame'] },
  { name: 'debug-rows', budget: 100, features: ['debug-rows'] },
  { name: 'debug', budget: 350, features: ['debug'] },
  // New for step 8 (the owner's word of 2026-12-09 14:23 UTC, split, never raise): `start` was 680 of 700 before the
  // replay's wiring, so the page's side of a replay (its speed, its fit, its test API) is a part of its own.
  // New for step 10c (the owner's word of 2026-12-09 14:23 UTC, split, never raise): the picture fitted to the safe
  // box, above a replay's bar and the thumbs, took `watch` past its budget, so the fit is a part of its own.
  { name: 'uncovered-view', budget: 150, features: ['uncovered-view'] },
  { name: 'fit', budget: 100, features: ['fit'] },
  { name: 'watch', budget: 100, features: ['watch'] },
  // Split out of `start` for step 9 (the owner's word of 2026-12-09 14:23 UTC, split, never raise): `start` was 700 of
  // 700 before the live change's port, so the test api (`window.__automata`) is a part of its own.
  { name: 'api', budget: 150, features: ['api'] },
  { name: 'downloads', budget: 50, features: ['downloads'] },
  { name: 'facade', budget: 250, features: ['make-host'] },
  { name: 'load-files', budget: 150, features: ['load-files'] },
  { name: 'room-loader', budget: 100, features: ['room-loader'] },
  { name: 'full-gate', budget: 150, features: ['full-gate'] },
  { name: 'first-steps', budget: 80, features: ['first-steps'] },
  { name: 'kit', budget: 60, features: ['kit'] },
  { name: 'extension-start', budget: 80, features: ['extension-start'] },
  { name: 'story-start', budget: 80, features: ['story-start'] },
  { name: 'stage-open', budget: 60, features: ['stage-open'] },
  { name: 'start', budget: 700, features: ['start'] },
]
