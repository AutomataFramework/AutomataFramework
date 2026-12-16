**368d61b PASS**

# Step 10c Fill the whole screen: end-to-end walk (SE-1, row 10c-w)

- Task: walk every journey step 10c added or changed, on the previews, at the three sizes, sideways and upright, in the
  example's 212 px box and with a notch's insets. Commit: this file only.
- Last commit walked: Framework `368d61b` (main; #239 = `2197256` plus #241, docs only), Examples `3ccac97` (main, #96),
  Site `23a17b1` (#181; main is now `897e2e9`, queue rows only).
- Next step: the wrap-up thread cherry-picks this file. Open decisions: none (the nits below are queue rows or owner looks).
- Walker: Opus 5.5, medium, a fresh thread that built nothing. Walked 2026-12-16, 16:05 to 16:48 UTC.

## What was walked

- **The live previews, each read from its deploy run.** Framework test game
  https://automata-framework-preview.ruken-beta.workers.dev/ (preview run on `368d61b`, success 12:10 UTC); Wide world
  https://automata-examples-preview.ruken-beta.workers.dev/wide-world/ and the ten other core examples (preview run on
  `3ccac97`, success 15:22 UTC); the Site https://automata-site-preview.ruken-beta.workers.dev/ (preview run on `23a17b1`,
  success 15:56 UTC). CI on each of those commits: success.
- **The Examples pin against npm's `preview` tag** (`history.md`, Lessons): Examples `package.json` pins
  `@automataframework/{core,2d,shell,tools}` at `0.0.1-preview.221.sha-2197256`; `npm view @automataframework/shell
  dist-tags` gives `preview: 0.0.1-preview.222.sha-368d61b`. One build apart: `368d61b` is #241, an audit file and a queue
  row, so no package code differs. The examples run on the merged S10c-1 shell.
- **How.** The container's own Playwright Chromium (`require('playwright')`), driving each page as a person does: fingers
  on `small-phone` (Pixel 5 at 360 by 640, and 640 by 360) and `tablet` (iPad gen 7 sizes and touch): `locator.tap` on
  buttons and real CDP touches on the drawn stick and buttons; clicks and keys on `computer` (1280 by 720, turned 720 by
  1280); keys only (Tab, Enter, arrows, Space, L); a stand-in pad (`navigator.getGamepads`: d-pad, A, Y, left stick).
  Menus were pressed by their names, never sent as events; the test API (`window.__automata`) was only read (screen,
  state, `view()`, `replay()`). Variants of the test game were made on the live preview by changing what it served
  (`page.route` on `automata.json`, `config/controls.json`, `config/page.json`, `config/theme.json`, the level's seconds):
  `grows` none and wider, pixel art, 2, 4 and 6 buttons, an example's frame (top bar and strip, the 212 px box).
- **Limits, said plainly.** No WebKit in this container: every WebKit line is "assumed to pass, not tested" (the owner's
  iPad walk covers it; CI's tablet piece runs WebKit). The tablet here is Chromium with an iPad's size and touch.
  Headless Chromium has no graphics card, so the shell's "This device has no graphics card" pop-up shows on every page;
  it was kept, and measured as the pop-up of each step. CDP's touchEnd lifts every finger, so on touch walks a tap of
  Jump while the stick was held lifted the thumb and put it back on the stick (as a thumb does). Two touch walks first
  missed a shelf by 2 px because my thumb jumped early, and one by a Jump tap lost in that re-placing; each was re-run and
  passed (the game was not at fault: the replays of the failed tries ended on their own hash). Font metrics differ between
  containers; no measure below is within a few px of a limit. Graphify was used for the readers of `viewOf`, `view2D`,
  `needsTurning` and the touch places before walking; the walk's list is the feature map's step 10c rows and the brief.
- Scripts (container only): `/home/user/se1-tools/` (`play.cjs`, `grows.cjs`, `six.cjs`, `presets.cjs`, `editor.cjs`,
  `turns.cjs`, `loadturn.cjs`, `replay.cjs`, `saves.cjs`, `ww.cjs`, `es.cjs`, `others.cjs`, `site.cjs`). Every picture and
  every log: `/mnt/project-files/step-10c-slice-end/walk/` (named below).

## Findings

No Important finding. Every step below is PASS.

1. **Known, not a new finding: in the 212 px box with six buttons, Block meets the "Time" chip** (row 10c-n (a), already
   queued). EVIDENCE: `log-six-212-box.json` `meetChips: ["Block/Time"]`; Block at 338,92 60x60. With 2 and 4 buttons
   nothing meets a chip (`log-b2-212-box.json`, `log-b4-212-box.json`). Left to the design round to judge.
2. **Nit: the two examples with a side pane keep a 16 by 9 game held upright.** UNIT: Examples `change-it-live`,
   `one-more-episode` (their page's pane layout). REQUIREMENT: spec Outcome ("the small phone view is a game that fills
   its frame, not a strip"); criterion 19 holds (the canvas covers the box, no black corner). EVIDENCE
   (`log-others-*.json`): game box upright 360x203 on the small phone, 810x456 on the tablet, 720x405 on the computer;
   sideways it grows (377x212, 745x694, 883x604). Every other example fills the whole box (360x492, 810x964, 720x1164).
   Picture: `other-one-more-episode-small-phone-upright.png`. EXPECTED: the pane under the game takes what the game does
   not need, or the owner says a strip is right for a pane example. FIX: an owner look on the screens page, then a
   queue row if wanted. Not a criterion, so it does not block.
3. **Nit: in the Site's upright phone frame (310 px wide) the strip's hint is cut: "Use the buttons on the scree".**
   UNIT: shell controls strip in a 310 px wide example. REQUIREMENT: drunk-grandma test (no word cut); criterion 17 names
   only the 212 px box, where the hint is whole (`ww-small-phone-sideways-touch-05-lines-on.png`). EVIDENCE:
   `site-small-phone-upright-02-play.png`. FIX: for the design round to judge with its shots; else a queue row.
4. **Nit, owner list: on a computer with touch shown, some buttons show their first letter beside others that show the
   word.** UNIT: shell touch button word rule (builder's call, word at 0.7 size). EVIDENCE: `log-six-1680x720.json`: Jump,
   Run, Skill whole; Dash "D", Block "B", Spellcasting "S" (`six-1680x720-play.png`); on phones Dash and Block show whole.
   It follows criterion 15 (the word shows when it fits at the player's text size; the computer's text is bigger). For the
   design round and the owner's list; not a failure.
5. **Pre-existing, nit: while the game's own list (`automata.json`) is still on its way, the page is blank white.**
   EVIDENCE: every file held 2 s: at 1 s, and turned, the page is white with no words (`load-turn-02-loading-upright.png`,
   `log-turns.json` `duringLoad.words: ""`). With only the sounds held (as the journey does) the black loading screen with
   its bar shows at once, and the safe box's variables appear about 4 s in, when the game's box is made
   (`log-load-turn.json`); the bar sits in the middle, inside the safe box, throughout. The spec's "with every file slow,
   the loading screen fills the box and the safe box's variables are already set" is met once the shell is up, not before.
   FIX: a queue row (the page's own background and a bar before the list arrives). Not step 10c's change.

## Framework test game (criteria 1 to 18), Framework `368d61b`

| # | Journey, step | Result | Evidence |
|---|---|---|---|
| F1 | Start: "Go on", "OK, let's play" (notice), "New game" by finger / click, each profile | PASS | every `log-sh-*.json` `steps` |
| F2 | Small phone sideways 640x360: canvas = box, part always seen whole, corners sky/ground, HUD, pause, stick, Jump, pop-up in the safe box | PASS | `log-sh-small-phone-sideways.json`: canvas 0,0 640x360, corners 28/43/58 and 47/74/58, 0 outside |
| F3 | Small phone upright 360x640: same | PASS | `log-sh-small-phone-upright.json`, `sh-small-phone-upright-01-play-0.5s.png` |
| F4 | Tablet sideways 1080x810 and upright 810x1080: same | PASS | `log-sh-tablet-sideways.json`, `log-sh-tablet-upright.json` |
| F5 | Computer 1280x720 and turned 720x1280: same | PASS | `log-sh-computer-sideways.json`, `log-sh-computer-upright.json` |
| F6 | Notch sideways 780x360 (47 left, 47 right, 21 below): every part inside the safe box, the picture still to every edge | PASS | `log-sh-small-phone-sideways-notch.json`: Stars at 59,12, Move 71,211, Jump 631,248; canvas 780x360 |
| F7 | Notch upright 360x780 (47 top, 34 below): same | PASS | `log-sh-small-phone-upright-notch.json`: Stars at 12,59, Pause 300,59 |
| F8 | Play looked at 0.5 s and 3.5 s apart, every number read at both; the square walks by finger / arrow key | PASS | each `log-sh-*.json`: "Time 5" then "Time 2" or "1"; square x 40 to 130-151; `*-01-play-0.5s.png`, `*-02-play-3.5s.png` |
| F9 | Pause by its own button, at every size | PASS | `pauseScreen: "pause"`, `*-03-pause.png` |
| F10 | Turn question: a game that grows both ways is never asked upright (phone, tablet) | PASS | `log-sh-small-phone-upright.json` steps: no question |
| F11 | `grows: none` upright on a phone and a tablet: "Turn your screen sideways", "Play upright anyway" plays | PASS | `sh-small-phone-none-upright-00-turn-question.png`, `log-sh-tablet-none-upright.json` |
| F12 | `grows: none`: shape kept, two canvases, corners a soft darker copy (never black, never the sharp picture), sideways long and upright | PASS | `log-sh-*-none-*.json`: corners 20/30/41 and 33/51/41 (sky 28/43/58, ground 47/74/58) |
| F13 | `grows: wider` upright: asked; then fill above and below, picture covers the width, no fill at the sides | PASS | `log-sh-small-phone-wider-upright.json`, `log-sh-tablet-wider-upright.json`: side middles 28/43/58 (sharp sky), top/bottom corners soft |
| F14 | `grows: wider` sideways on a long phone: not asked, covers, one canvas | PASS | `log-sh-small-phone-wider-sideways.json` |
| F15 | Pixel art: whole-number scale (or under 1 on the upright phone, 0.5625), canvas covers the box | PASS | `log-sh-*-pixel-*.json`: scale 1 and 2 sideways, covers true |
| F16 | Two buttons on 640x360, 780x360 with notch, 1680x720, 360x640, tablet upright, 212 px box: whole in the safe box, 8 px apart, 44 px or more, off pause and chips, pop-up meets none | PASS | `log-b2-*.json`, `b2-*-play.png` |
| F17 | Four buttons: same six screens | PASS | `log-b4-*.json`, `b4-*-play.png` |
| F18 | Six buttons: same six screens (the 212 px box's chip: finding 1) | PASS | `log-six-*.json`, `six-*-play.png` |
| F19 | From the corners: stick and buttons the same px from their corners of the safe box on 640x360, 780x360 notch and 1680x720 | PASS | `fromCorners` identical on all three: [76,76], [62,51], [153,51], [153,142], [62,142], [244,51], [244,142] |
| F20 | Upright with touch: no control meets the part always seen (phone, tablet; 2, 4, 6 buttons) | PASS | `log-six-360x640.json`, `log-six-tablet-upright.json` `padsMeetAlwaysSeen: []` |
| F21 | Words: "Jump", "Run", "Dash", "Skill", "Block" whole on phones; "Spellcasting" shows "S" (finding 4 for the computer) | PASS | `log-six-640x360.json` `shows` |
| F22 | "Help with buttons" on, six buttons, sideways: main 120 px, others 100, none meet, none under 44 | PASS | `log-help-sideways.json` |
| F23 | Same upright 360x640 and in the 212 px box (shown a size smaller there: 100 and 80) | PASS | `log-help-upright.json`, `log-help-box.json`, `help-*-02-play-help-on.png` |
| F24 | "Help with buttons" off: every control back where and how big it was | PASS | `backAsBefore: true` in all three |
| F25 | Editor (Settings, Controls, "Move the on-screen buttons"): a finger drag lands on the 8 px grid from the corner | PASS | `log-editor.json`: stick to across 112, up 96 |
| F26 | Editor move buttons: "Move: Right", "Move: Up" move it 8 px | PASS | `moveButtonStep: [8, -8]` |
| F27 | A turn with the editor open: still the editor, draft not kept yet, every control whole in the safe box | PASS | `afterTurnScreen: "move-controls"`, `keptBeforeSave: []`, `editor-03-editor-turned.png` |
| F28 | Save keeps the draft (across 120, up 104 from the left corner); Cancel after a drag keeps nothing new | PASS | `keptAfterSave`, `cancelKeptNothing: true` |
| F29 | A held stick through a turn: walking before, stands still two looks apart after the turn and after the lift; a fresh push walks | PASS | `log-turns.json` `held` |
| F30 | A turn while the files load: loading bar inside the safe box upright with a notch and after the turn; first frame fills the turned box | PASS | `log-load-turn.json`, `load-turn-0*.png` (finding 5 on the blank start) |
| F31 | Replay: the round won by holding the mouse on each star; "Watch the replay" ends on the round's hash on 640x360, 780x360 and 360x640; the picture sits above the replay's bar | PASS | `log-replay.json`: `same: true` x3, tick 212 of 212 |
| F32 | Saves: two saves of one paused moment, one on 780x360 and one on 640x360: pictures 160x90, 0% of pixels differ; "Your saves" shows the part always seen | PASS | `log-saves.json`, `saves-02-your-saves.png` |
| F33 | WebKit (`tablet` iPad): `env()` behind the variables, box changes, edge fill copy | assumed to pass, not tested | no WebKit here; CI tablet piece |

## Wide world (criterion 19), Examples `3ccac97`

| # | Journey, step | Result | Evidence |
|---|---|---|---|
| W1 | Cover then "Tap to try" (touch) / "Click to try" (keys, pad) | PASS | `ww-cover-212.png`, each `log-ww-*.json` steps |
| W2 | Menu fits the 212 px box in English ("New game", "Settings" whole, no scroll) | PASS | `ww-small-phone-sideways-*-02-menu.png`, `menuOutsideBox: []` |
| W3 | Menu fits the 212 px box in Spanish ("Juego nuevo", "Ajustes" whole, list scrolls 0 px) | PASS | `log-ww-es.json`, `ww-menu-212-es.png` |
| W4 | Touch only, small phone sideways (the 212 px box): cover, language, menu, play seen 0.5 s and 3.5 s apart, Lines on/off, a star by stick and Jump, "Stars 1", walk to the flag, win card, replay same hash | PASS | `log-ww-small-phone-sideways-touch.json`, `ww-small-phone-sideways-touch-0*.png` |
| W5 | Touch only, small phone upright (360x492 box) | PASS | `log-ww-small-phone-upright-touch.json` (second run; on the first my thumb jumped 2 px short of a shelf) |
| W6 | Touch only, tablet sideways (1080x694) and upright (810x964) | PASS | `log-ww-tablet-*-touch.json` |
| W7 | Keys only, computer sideways (1280x604 box) and upright (720x1164) | PASS | `log-ww-computer-*-keys.json` |
| W8 | Keys only, small phone sideways (212 px box) | PASS | `log-ww-small-phone-sideways-keys.json` |
| W9 | Pad only, computer sideways and upright | PASS | `log-ww-computer-*-pad.json` |
| W10 | Pad only, small phone sideways (212 px box) | PASS | `log-ww-small-phone-sideways-pad.json` |
| W11 | Every walk: canvas covers the game's box, part always seen whole, no black corner, controls whole and apart | PASS | `checks` in every `log-ww-*.json` |
| W12 | "Lines": a white dashed line round a box of the game's shape (640:360), whole on screen; a second press turns it off | PASS | `lines.corner` 26 to 117 white dashes; `ww-*-05-lines-on.png` |
| W13 | The replay ends on the round's own hash, every walk | PASS | `replay.same: true` |
| W14 | Every other core example plays and fills its box, no black corner, small phone, tablet, computer, sideways and upright (60 runs) | PASS | `log-others-*.json`, `other-*.png` (finding 2 on the pane examples) |
| W15 | music-and-sounds (grows none): two canvases, edge fill corners 15/27/20 and 19/18/30, never black | PASS | `log-others-*.json` (dark fill is the design round's owner look) |

## Site (criterion 20), Site `23a17b1`

| # | Journey, step | Result | Evidence |
|---|---|---|---|
| S1 | Small phone upright 360x640: frame 310x512, game box 310x364, not taller than the screen | PASS | `log-site.json`, `site-small-phone-upright-02-play.png` |
| S2 | Small phone sideways 640x360: frame 590x360, game box 590x212 | PASS | `site-small-phone-sideways-02-play.png` |
| S3 | Tablet upright (512x436, box 512x288) and sideways (662x520): the 16 by 9 rule as before | PASS | `log-site.json` |
| S4 | Computer: frame 662x520, game box 662x372, as before | PASS | `site-computer-02-play.png` |
| S5 | The Wide world row, after "One more episode", links to /examples/wide-world/; a press opens its page | PASS | `rowAfter`, `rowHref` in `log-site.json` |
| S6 | Its frame loads the real example: "Tap to try", "Go on", "New game", the canvas covers its box at every size | PASS | `canvasCovers: true` x5, `site-*-02-play.png` |
| S7 | No page wider than the screen | PASS | `scrollWidthOk: true` x5 |
| S8 | A finger in the game does not scroll the page; only the bar and the strip should (owner 16:00 UTC, queued as a Site row) | known, not walked as a finding | Site review P1 evidence |
