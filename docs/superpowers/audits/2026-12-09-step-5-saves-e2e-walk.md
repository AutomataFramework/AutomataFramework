# Step 5 Saves: end-to-end walk (SE-1)

- Task: SE-1, the slice-end walk of step 5 Saves (spec `specs/2026-12-08-step-5-saves-design.md`, criterion 16).
- Last commit: walked Framework main 86f838c, Examples main 05487d3, Site main 837c0fd (each main preview deployed from that commit).
- Next step: SE-2 design round (its own thread), then the screens page (SE-3) and the owner's walk (SE-4).
- Open decisions: none.

Walker: a fresh thread (Opus 5.5, medium) that built nothing in the slice. Walked 2026-12-09 00:58 to 01:19 UTC on the live main
previews: `automata-framework-preview` (shell test game), `automata-examples-preview/save-and-come-back/` and
`automata-site-preview/examples/save-and-come-back/`. Every step was a real key, pad button or tap on the page, read back from the
page; the test hook `window.__automata` was used only to read state, and on touch to move the square (the slice changed no
touch movement). Shots: `/mnt/project-files/step-5-slice-end/walk/` (named in each line). Scripts: `/mnt/project-files/step-5-slice-end/walk-scripts/`.

**Result: 102 steps, 102 PASS, 0 FAIL.** Keyboard-only and pad-only walks of the saves screens both pass.

## Notes (no FAIL; for the design round and the screens page)

- The saving sign sits bottom right of the game box over play (spec line 149) and top right over a menu screen (the owner
  approved top right over a screen on #162 at 0f09b76, 22:56 UTC 12-08). Both are as approved; the spec's "same everywhere"
  line (626) no longer says so. Spec wording only, for the retrospective.
- Continue opens "Your saves" rather than playing the newest save at once: as the spec says (line 291).
- The test game lasts about six seconds, so each journey after "Save by hand" starts a new game from the menu.
- Not walked here, and why: WebKit (the tablet profile in CI runs `saves.spec.ts` and `save-cards.spec.ts`; this container has
  only Chromium) and WebGPU pictures. Both are SE-4 steps for the owner on the iPad and the Mac (criterion 2). Safari private
  browsing (criterion 9) and offline are covered by `saves.spec.ts` in CI, not by this walk.
- Headless Chromium shows "This device has no graphics card the game can use" on every page: the walker's machine, not the slice.

### Computer 1280x720, keyboard only

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Start | language and flashing-lights screens pass | PASS | menu reached by keys |
| Start | menu with no save has no Continue | PASS | buttons: New game / Settings › / Bring in a save / Close; computer-keys-01-menu-no-save.png |
| Start | New game starts play | PASS | screen play |
| Play | looks apart: 0.5 s and 3.5 s | PASS | tick 3 -> 215; Stars chip reads 0 at both (no star yet, so the same is right); computer-keys-02-play-0.5s.png, computer-keys-03-play-3.5s.png |
| Checkpoint | walk onto the first star | PASS | Stars 1 |
| Checkpoint | saving sign shows over play (spec: bottom right of the game box) | PASS | sign at x 1228, y 668 of 1280x720; computer-keys-04-star-saving-sign.png |
| Checkpoint | Autosave holds a picture, play time and stars; Save 1-3 untouched | PASS | picture 1791 chars, played 308, Save 1-3 empty |
| Pause | pause shows Save and Load | PASS | buttons: Resume / Save › / Load › / Settings › / Main menu; computer-keys-05-pause.png |
| Pause | pausing wrote nothing | PASS | slots the same before and after pause |
| Save by hand | Save opens "Save your game" with Save 1-3, no Autosave | PASS | focus on "Save 1 Empty"; computer-keys-06-save-your-game.png |
| Save by hand | Save 1 saves at once and the card fills in | PASS | card "Save 1 Stars 1 · Under 1 min played Today 1:03 AM"; computer-keys-07-saved-save-1-sign.png; computer-keys-08-save-1-filled.png |
| Save by hand | Back returns to pause | PASS | pause |
| Save over | new game, Save 1 again asks first with Keep it focused | PASS | question shown, focus "Keep it"; computer-keys-09-save-over-question.png |
| Save over | Keep it changes nothing; Save over it writes | PASS | Keep it left the file byte for byte, focus back on "Save 1 Stars 1 · Under 1 min played Today 1:03 AM"; Save over it rewrote it |
| Load | Load from pause shows "Your saves", Autosave first | PASS | cards: Autosave Stars 1 · Under 1 min played Today 1 / Save 1 Stars 0 · Under 1 min played Today 1:0 / Save 2 Empty / Save 3 Empty; computer-keys-10-your-saves-0.5s.png, computer-keys-11-your-saves-3.5s.png |
| Load | cards show a picture each | PASS | 2 pictures drawn |
| Load | Save 1 loads (play saved, so no question) to where it was saved | PASS | play came back at tick 40 (saved at 16), square at 40,218, Stars 0 |
| Delete | bin on Save 1 asks first, Keep it the main button, then deletes | PASS | question "Delete Save 1? You can't get it back. Keep it Delete", focus "Keep it"; computer-keys-12-delete-question.png; computer-keys-13-save-1-deleted.png |
| Leave | unsaved play asks before Main menu | PASS | question "Leave the game? What you did since your last save will be lost. Keep playing Leave", focus "Keep playing"; computer-keys-14-leave-question.png |
| Leave | the main button keeps playing; nothing is lost | PASS | main button kept the player on pause |
| Come back | after a reload the menu shows Continue, and it plays a save | PASS | Continue played through "Your saves" (Autosave Sta, Save 1 Empty, Save 2 Empty, Save 3 Empty), Stars 1; computer-keys-15-menu-with-continue.png |

### Computer 1280x720, gamepad only (stand-in pad, standard layout)

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Start | language and flashing-lights screens pass | PASS | menu reached by pad |
| Start | menu with no save has no Continue | PASS | buttons: New game / Settings › / Bring in a save / Close; computer-pad-01-menu-no-save.png |
| Start | New game starts play | PASS | screen play |
| Play | looks apart: 0.5 s and 3.5 s | PASS | tick 6 -> 220; Stars chip reads 0 at both (no star yet, so the same is right); computer-pad-02-play-0.5s.png, computer-pad-03-play-3.5s.png |
| Checkpoint | walk onto the first star | PASS | Stars 1 |
| Checkpoint | saving sign shows over play (spec: bottom right of the game box) | PASS | sign at x 1228, y 668 of 1280x720; computer-pad-04-star-saving-sign.png |
| Checkpoint | Autosave holds a picture, play time and stars; Save 1-3 untouched | PASS | picture 1791 chars, played 316, Save 1-3 empty |
| Pause | pause shows Save and Load | PASS | buttons: Resume / Save › / Load › / Settings › / Main menu; computer-pad-05-pause.png |
| Pause | pausing wrote nothing | PASS | slots the same before and after pause |
| Save by hand | Save opens "Save your game" with Save 1-3, no Autosave | PASS | focus on "Save 1 Empty"; computer-pad-06-save-your-game.png |
| Save by hand | Save 1 saves at once and the card fills in | PASS | card "Save 1 Stars 0 · Under 1 min played Today 1:10 AM"; computer-pad-07-saved-save-1-sign.png; computer-pad-08-save-1-filled.png |
| Save by hand | Back returns to pause | PASS | pause |
| Save over | new game, Save 1 again asks first with Keep it focused | PASS | question shown, focus "Keep it"; computer-pad-09-save-over-question.png |
| Save over | Keep it changes nothing; Save over it writes | PASS | Keep it left the file byte for byte, focus back on "Save 1 Stars 0 · Under 1 min played Today 1:10 AM"; Save over it rewrote it |
| Load | Load from pause shows "Your saves", Autosave first | PASS | cards: Autosave Stars 1 · Under 1 min played Today 1 / Save 1 Stars 0 · Under 1 min played Today 1:1 / Save 2 Empty / Save 3 Empty; computer-pad-10-your-saves-0.5s.png, computer-pad-11-your-saves-3.5s.png |
| Load | cards show a picture each | PASS | 2 pictures drawn |
| Load | Save 1 loads (play saved, so no question) to where it was saved | PASS | play came back at tick 54 (saved at 25), square at 40,218, Stars 0 |
| Delete | bin on Save 1 asks first, Keep it the main button, then deletes | PASS | question "Delete Save 1? You can't get it back. Keep it Delete", focus "Keep it"; computer-pad-12-delete-question.png; computer-pad-13-save-1-deleted.png |
| Leave | unsaved play asks before Main menu | PASS | question "Leave the game? What you did since your last save will be lost. Keep playing Leave", focus "Keep playing"; computer-pad-14-leave-question.png |
| Leave | the main button keeps playing; nothing is lost | PASS | main button kept the player on pause |
| Come back | after a reload the menu shows Continue, and it plays a save | PASS | Continue played through "Your saves" (Autosave Sta, Save 1 Empty, Save 2 Empty, Save 3 Empty), Stars 1; computer-pad-15-menu-with-continue.png |

### Small phone 640x360 sideways (Pixel 5), touch

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Start | language and flashing-lights screens pass | PASS | menu reached by touch |
| Start | menu with no save has no Continue | PASS | buttons: New game / Settings › / Bring in a save / Close; phone-touch-01-menu-no-save.png |
| Start | New game starts play | PASS | screen play |
| Play | looks apart: 0.5 s and 3.5 s | PASS | tick 1 -> 216; Stars chip reads 0 at both (no star yet, so the same is right); phone-touch-02-play-0.5s.png, phone-touch-03-play-3.5s.png |
| Checkpoint | walk onto the first star | PASS | Stars 1 |
| Checkpoint | saving sign shows over play (spec: bottom right of the game box) | PASS | sign at x 588, y 308 of 640x360; phone-touch-04-star-saving-sign.png |
| Checkpoint | Autosave holds a picture, play time and stars; Save 1-3 untouched | PASS | picture 1783 chars, played 308, Save 1-3 empty |
| Pause | pause shows Save and Load | PASS | buttons: Resume / Save › / Load › / Settings › / Main menu; phone-touch-05-pause.png |
| Pause | pausing wrote nothing | PASS | slots the same before and after pause |
| Save by hand | Save opens "Save your game" with Save 1-3, no Autosave | PASS | focus on "Save your game Save 1 Empty Save 2 Empty Save 3 Empty ‹ Back"; phone-touch-06-save-your-game.png |
| Save by hand | Save 1 saves at once and the card fills in | PASS | card "Save 1 Stars 1 · Under 1 min played Today 1:13 AM"; phone-touch-07-saved-save-1-sign.png; phone-touch-08-save-1-filled.png |
| Save by hand | Back returns to pause | PASS | pause |
| Save over | new game, Save 1 again asks first with Keep it focused | PASS | question shown, focus "Save over Save 1? What is in it now will be gone. Keep itSave over it"; phone-touch-09-save-over-question.png |
| Save over | Keep it changes nothing; Save over it writes | PASS | Keep it left the file byte for byte, focus back on "Save 1 Stars 1 · Under 1 min played Today 1:13 AM"; Save over it rewrote it |
| Load | Load from pause shows "Your saves", Autosave first | PASS | cards: Autosave Stars 1 · Under 1 min played Today 1 / Save 1 Stars 0 · Under 1 min played Today 1:1 / Save 2 Empty / Save 3 Empty; phone-touch-10-your-saves-0.5s.png, phone-touch-11-your-saves-3.5s.png |
| Load | cards show a picture each | PASS | 2 pictures drawn |
| Load | Save 1 loads (play saved, so no question) to where it was saved | PASS | play came back at tick 46 (saved at 21), square at 40,218, Stars 0 |
| Delete | bin on Save 1 asks first, Keep it the main button, then deletes | PASS | question "Delete Save 1? You can't get it back. Keep it Delete", focus "Keep it"; phone-touch-12-delete-question.png; phone-touch-13-save-1-deleted.png |
| Leave | unsaved play asks before Main menu | PASS | question "Leave the game? What you did since your last save will be lost. Keep playing Leave", focus "Keep playing"; phone-touch-14-leave-question.png |
| Leave | the main button keeps playing; nothing is lost | PASS | main button kept the player on pause |
| Come back | after a reload the menu shows Continue, and it plays a save | PASS | Continue played through "Your saves" (Autosave Sta, Save 1 Empty, Save 2 Empty, Save 3 Empty), Stars 1; phone-touch-15-menu-with-continue.png |

### Tablet 1080x810 sideways (iPad gen 7 profile on Chromium), touch

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Start | language and flashing-lights screens pass | PASS | menu reached by touch |
| Start | menu with no save has no Continue | PASS | buttons: New game / Settings › / Bring in a save / Close; tablet-touch-01-menu-no-save.png |
| Start | New game starts play | PASS | screen play |
| Play | looks apart: 0.5 s and 3.5 s | PASS | tick 2 -> 219; Stars chip reads 0 at both (no star yet, so the same is right); tablet-touch-02-play-0.5s.png, tablet-touch-03-play-3.5s.png |
| Checkpoint | walk onto the first star | PASS | Stars 1 |
| Checkpoint | saving sign shows over play (spec: bottom right of the game box) | PASS | sign at x 1028, y 758 of 1080x810; tablet-touch-04-star-saving-sign.png |
| Checkpoint | Autosave holds a picture, play time and stars; Save 1-3 untouched | PASS | picture 1763 chars, played 313, Save 1-3 empty |
| Pause | pause shows Save and Load | PASS | buttons: Resume / Save › / Load › / Settings › / Main menu; tablet-touch-05-pause.png |
| Pause | pausing wrote nothing | PASS | slots the same before and after pause |
| Save by hand | Save opens "Save your game" with Save 1-3, no Autosave | PASS | focus on "Save your game Save 1 Empty Save 2 Empty Save 3 Empty ‹ Back"; tablet-touch-06-save-your-game.png |
| Save by hand | Save 1 saves at once and the card fills in | PASS | card "Save 1 Stars 0 · Under 1 min played Today 1:13 AM"; tablet-touch-07-saved-save-1-sign.png; tablet-touch-08-save-1-filled.png |
| Save by hand | Back returns to pause | PASS | pause |
| Save over | new game, Save 1 again asks first with Keep it focused | PASS | question shown, focus "Keep it"; tablet-touch-09-save-over-question.png |
| Save over | Keep it changes nothing; Save over it writes | PASS | Keep it left the file byte for byte, focus back on "Save 1 Stars 0 · Under 1 min played Today 1:13 AM"; Save over it rewrote it |
| Load | Load from pause shows "Your saves", Autosave first | PASS | cards: Autosave Stars 1 · Under 1 min played Today 1 / Save 1 Stars 0 · Under 1 min played Today 1:1 / Save 2 Empty / Save 3 Empty; tablet-touch-10-your-saves-0.5s.png, tablet-touch-11-your-saves-3.5s.png |
| Load | cards show a picture each | PASS | 2 pictures drawn |
| Load | Save 1 loads (play saved, so no question) to where it was saved | PASS | play came back at tick 45 (saved at 20), square at 40,218, Stars 0 |
| Delete | bin on Save 1 asks first, Keep it the main button, then deletes | PASS | question "Delete Save 1? You can't get it back. Keep it Delete", focus "Keep it"; tablet-touch-12-delete-question.png; tablet-touch-13-save-1-deleted.png |
| Leave | unsaved play asks before Main menu | PASS | question "Leave the game? What you did since your last save will be lost. Keep playing Leave", focus "Keep playing"; tablet-touch-14-leave-question.png |
| Leave | the main button keeps playing; nothing is lost | PASS | main button kept the player on pause |
| Come back | after a reload the menu shows Continue, and it plays a save | PASS | Continue played through "Your saves" (Autosave Sta, Save 1 Empty, Save 2 Empty, Save 3 Empty), Stars 1; tablet-touch-15-menu-with-continue.png |

### Saves example + Site, computer

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Example | cover: top bar and "Click (or Tap) to try", nothing plays | PASS | computer-example-01-cover.png; frames: /save-and-come-back/ |
| Example | Click (or Tap) to try opens the game menu with the one-line how-to | PASS | menu text: "Save and come back Collect a star. Reload the page, then press Continue. New game This device has no graphics card the game can use, so it may run slowly. × Sav"; computer-example-02-menu.png |
| Example | New game plays; looks apart 0.5 s and 3.5 s | PASS | tick 0 -> 214; game {"stars":0}; computer-example-03-play-0.5s.png, computer-example-04-play-3.5s.png |
| Example | a star is collected and the Autosave is written with a picture | PASS | game now {"stars":1}; Autosave in automata:save-and-come-back:save:auto with picture; computer-example-05-star-sign.png (move fed through the test hook) |
| Example | reload, Continue opens the saves, the Autosave card has a picture, and play comes back with the star | PASS | came back with {"stars":1}; computer-example-06-menu-with-continue.png, computer-example-07-your-saves.png |
| Site | example page row shows "Save and come back", its frame loads, and its share picture is served | PASS | og:image https://automataframework.com/examples/save-and-come-back.png; preview serves the picture (36383 bytes, kept as site-share-picture-save-and-come-back.png); row "Save and come back"; computer-example-08-site-example-page.png |

### Saves example + Site, small phone sideways, touch

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Example | cover: top bar and "Click (or Tap) to try", nothing plays | PASS | phone-example-01-cover.png; frames: /save-and-come-back/ |
| Example | Click (or Tap) to try opens the game menu with the one-line how-to | PASS | menu text: "Save and come back Collect a star. Reload the page, then press Continue. New game This device has no graphics card the game can use, so it may run slowly. × Sav"; phone-example-02-menu.png |
| Example | New game plays; looks apart 0.5 s and 3.5 s | PASS | tick 1 -> 215; game {"stars":0}; phone-example-03-play-0.5s.png, phone-example-04-play-3.5s.png |
| Example | a star is collected and the Autosave is written with a picture | PASS | game now {"stars":1}; Autosave in automata:save-and-come-back:save:auto with picture; phone-example-05-star-sign.png (move fed through the test hook) |
| Example | reload, Continue opens the saves, the Autosave card has a picture, and play comes back with the star | PASS | came back with {"stars":1}; phone-example-06-menu-with-continue.png, phone-example-07-your-saves.png |
| Site | example page row shows "Save and come back", its frame loads, and its share picture is served | PASS | og:image https://automataframework.com/examples/save-and-come-back.png; preview serves the picture (36383 bytes, kept as site-share-picture-save-and-come-back.png); row "Save and come back"; phone-example-08-site-example-page.png |

### Saves example + Site, tablet sideways, touch

| Journey | Step | Result | Evidence |
|---|---|---|---|
| Example | cover: top bar and "Click (or Tap) to try", nothing plays | PASS | tablet-example-01-cover.png; frames: /save-and-come-back/ |
| Example | Click (or Tap) to try opens the game menu with the one-line how-to | PASS | menu text: "Save and come back Collect a star. Reload the page, then press Continue. New game This device has no graphics card the game can use, so it may run slowly. × Sav"; tablet-example-02-menu.png |
| Example | New game plays; looks apart 0.5 s and 3.5 s | PASS | tick 1 -> 217; game {"stars":0}; tablet-example-03-play-0.5s.png, tablet-example-04-play-3.5s.png |
| Example | a star is collected and the Autosave is written with a picture | PASS | game now {"stars":1}; Autosave in automata:save-and-come-back:save:auto with picture; tablet-example-05-star-sign.png (move fed through the test hook) |
| Example | reload, Continue opens the saves, the Autosave card has a picture, and play comes back with the star | PASS | came back with {"stars":1}; tablet-example-06-menu-with-continue.png, tablet-example-07-your-saves.png |
| Site | example page row shows "Save and come back", its frame loads, and its share picture is served | PASS | og:image https://automataframework.com/examples/save-and-come-back.png; preview serves the picture (36383 bytes, kept as site-share-picture-save-and-come-back.png); row "Save and come back"; tablet-example-08-site-example-page.png |
