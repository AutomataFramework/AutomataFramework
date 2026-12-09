# Step 6 Sound: end-to-end walk (SE-1)

- Task: SE-1, the slice-end walk of step 6 Sound (spec `specs/2026-12-09-step-6-sound-design.md`, criterion 25).
- Last commit: walked Framework main df27703, Examples main a0ccc7a, Site main 4154ec5 (each main preview deployed from that commit, its `preview` run green).
- Next step: SE-2 design round (its own thread, side by side), then the screens page (SE-3) and the owner's walk (SE-4).
- Open decisions: none.

Walker: a fresh thread (Opus 5.5, medium) that built nothing in the slice. Walked 2026-12-09 10:50 to 11:00 UTC on the live main
previews: `automata-framework-preview` (the shell test game, `?edition=ultimate` so it has episode two),
`automata-examples-preview/music-and-sounds/` and `automata-site-preview/examples/music-and-sounds/`. Every step was a real key,
stand-in pad button, tap or finger (Chromium's touch driver, several fingers at once) on the page, read back from the page. The
test hook `window.__automata` was used only to read what plays (`sound()`, `gain()`, `played()`) and the state, with one
exception named in its line (the 40-effect burst). In the example, each sound's start was listened to (`AudioBufferSourceNode.start`
wrapped to note its offset, as the Examples harness case does) to read where a track resumed. Shots:
`/mnt/project-files/step-6-slice-end/walk/` (named in each line). Scripts: `/mnt/project-files/step-6-slice-end/walk-scripts/`
(`walk.cjs`, `ex.cjs`, `all.cjs`).

**Result: 208 steps, 208 PASS, 0 FAIL.** Touch-only, keyboard-only and pad-only walks of the Sound screen all pass (criterion 25).

## Notes (no FAIL; for the design round and the screens page)

- One early try measured the Sound screen's Mute row at 43 px in the 212 px box: it was read while the screen was still sliding
  in. Read after the move settles (as `sound.spec.ts` does) it is 44.00 px in English and Spanish, notice up or closed. The walk
  now waits for moves to settle before every measure; every row below was measured settled. The row is exactly at the 44 px floor
  in the 212 px box: the design round may want a little room there.
- The 212 px box was walked two ways: the test game at a 640 by 212 page (the journeys' stand-in), en and es, with the notice
  kept up on every screen, and the example's own page at 640 by 360 (Pixel 5 sideways), where the game's box measured 212 px.
  On the Site's example page at 640 by 360 the frame is larger than the screen (its box 332 px; the page scrolls), so the Site
  row is walked for the row and the frame, not for the 212 px box.
- Retry (criterion 2): Try again after time runs out keeps the same track and starts no new copy, since the game asks for its
  track every step from its state.
- Example: a save is made where the star is caught (the star is a checkpoint); the stars are placed at random, so in these runs
  the Autosave was made in the Cave and the walk went to the Garden before loading it (the spec names Garden then Cave; the same
  journey the other way round).
- The "Effects (5)" burst of 40 was started through the test game's own test hook (`soundBurst`, as `sound.spec.ts` does): no
  player can ask for 40 at once in the test game.
- Not walked here, and why: WebKit (this container has only Chromium; CI's `tablet` profile runs `sound.spec.ts`, core's
  `audio.spec.ts`, `touch-forgiving.spec.ts` and `small-screens.spec.ts` on WebKit), real speakers, the silent switch and a real
  thumb: assumed to pass, not tested; they are SE-4 steps for the owner on the iPad and the Mac, with sound on. Also left to CI
  and not walked by hand: sound before the first press (11; headless Chromium lets sound play before a press, so `sound.spec.ts`
  holds the AudioContext to test it), a sound file that never answers or fails and going offline (edge cases), the 1 ms timing
  of 64 asks (12), the pure-function cases of 13 to 15, `packages/2d`'s own cancelled finger (17) and the debug library's licence
  line (21).
- Headless Chromium shows "This device has no graphics card the game can use" on every page: the walker's machine, not the slice.
  It was kept up and measured as criterion 18 asks.

### Computer 1280x720, keyboard only, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (en) and flashing-lights screens pass by keys | PASS | menu reached by keys |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 3 row(s): New game / Settings › / Bring in a save; computer-keys-en-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.9999334086560748}], background [{"id":"wind","level":0.9999334086560748}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pause" | PASS | aria-label "Pause" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 96 -> 310, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; computer-keys-en-02-play-0.5s.png, computer-keys-en-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Try again / Main menu; sounds started 2 -> 2; computer-keys-en-04-lose.png |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by keys; 4 buttons in 4 row(s): Next episode › / Play again / Credits › / Main menu; computer-keys-en-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 13.48 s: [["music",0.97],["music-two",0.23]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; computer-keys-en-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Everything 96.78px / Music 96.78px / Effects 96.78px / Background sound 96.78px / Mute all sound 77px; computer-keys-en-07-sound-0.5s.png, computer-keys-en-08-sound-3.5s.png |
| Sound screen (9) | "Background sound" slider moved by keys alone sets its own bus only | PASS | setting 70 -> 80; background gain 0.0754 -> 0.1194 (30% off play); music and effects unchanged; computer-keys-en-09-background-slider.png |
| Sound screen (9) | "Mute all sound" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; computer-keys-en-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Keep playing / Load"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continue / New game / Settings › in 3 row(s); save in episode one; music [{"id":"music","level":0.9995566843700359}], background [{"id":"wind","level":0.9995566843700359}]; computer-keys-en-11-menu-with-continue.png |
| Effects (5) | a burst of 40 long effects never has more than 16 playing; music and wind keep playing | PASS | most at once 16; music [{"id":"music","level":1}]; wind [{"id":"wind","level":1}] (burst started through the test game's test hook `soundBurst`, as sound.spec.ts does; a player cannot ask for 40) |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Computer 1280x720, gamepad only (stand-in pad, standard layout), English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (en) and flashing-lights screens pass by pad | PASS | menu reached by pad |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 3 row(s): New game / Settings › / Bring in a save; computer-pad-en-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.999786610463383}], background [{"id":"wind","level":0.999786610463383}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pause" | PASS | aria-label "Pause" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 97 -> 311, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; computer-pad-en-02-play-0.5s.png, computer-pad-en-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Try again / Main menu; sounds started 2 -> 2; computer-pad-en-04-lose.png |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by pad; 4 buttons in 4 row(s): Next episode › / Play again / Credits › / Main menu; computer-pad-en-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 12.29 s: [["music",0.98],["music-two",0.21]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; computer-pad-en-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Everything 96.78px / Music 96.78px / Effects 96.78px / Background sound 96.78px / Mute all sound 77px; computer-pad-en-07-sound-0.5s.png, computer-pad-en-08-sound-3.5s.png |
| Sound screen (9) | "Background sound" slider moved by pad alone sets its own bus only | PASS | setting 70 -> 80; background gain 0.0754 -> 0.1194 (30% off play); music and effects unchanged; computer-pad-en-09-background-slider.png |
| Sound screen (9) | "Mute all sound" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; computer-pad-en-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Keep playing / Load"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continue / New game / Settings › in 3 row(s); save in episode one; music [{"id":"music","level":0.9999638662114191}], background [{"id":"wind","level":0.9999638662114191}]; computer-pad-en-11-menu-with-continue.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Computer 1280x720, keyboard only, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (es) and flashing-lights screens pass by keys | PASS | menu reached by keys |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 3 row(s): Juego nuevo / Ajustes › / Traer una partida; computer-keys-es-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.999786610463383}], background [{"id":"wind","level":0.999786610463383}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pausa" | PASS | aria-label "Pausa" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 354,623 572x81 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 96 -> 310, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; computer-keys-es-02-play-0.5s.png, computer-keys-es-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Volver a intentar / Menú principal; sounds started 2 -> 2; computer-keys-es-04-lose.png |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by keys; 4 buttons in 4 row(s): Siguiente episodio › / Jugar otra vez / Créditos › / Menú principal; computer-keys-es-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 13.92 s: [["music",0.97],["music-two",0.23]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; computer-keys-es-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Todo 96.78px / Música 96.78px / Efectos 96.78px / Sonido de fondo 96.78px / Silenciar todo 77px; computer-keys-es-07-sound-0.5s.png, computer-keys-es-08-sound-3.5s.png |
| Sound screen (9) | "Sonido de fondo" slider moved by keys alone sets its own bus only | PASS | setting 70 -> 80; background gain 0.0754 -> 0.1194 (30% off play); music and effects unchanged; computer-keys-es-09-background-slider.png |
| Sound screen (9) | "Silenciar todo" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; computer-keys-es-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Seguir jugando / Cargar"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continuar / Juego nuevo / Ajustes › in 3 row(s); save in episode one; music [{"id":"music","level":0.9999638662114191}], background [{"id":"wind","level":0.9999638662114191}]; computer-keys-es-11-menu-with-continue.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Small phone 640x360 sideways (Pixel 5), touch, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (en) and flashing-lights screens pass by touch | PASS | menu reached by touch |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 2 row(s): New game / Settings › / Bring in a save; phone-touch-en-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 99,285 442x63 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pause" | PASS | aria-label "Pause" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 154,285 364x63 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 99 -> 317, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; phone-touch-en-02-play-0.5s.png, phone-touch-en-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Try again / Main menu; sounds started 2 -> 2; phone-touch-en-04-lose.png |
| Touch (15) | on-screen controls 8 px or more apart, from the edges and the pause button | PASS | 2 pads, every gap 8 px or more |
| Touch (13) | a finger 12 px past Jump presses Jump; the square does not walk to it | PASS | under the finger: CANVAS; Jump held, jumping 0 -> 10; square stayed at 40,170 |
| Touch (16) | holding the picture, a second finger presses and lifts Jump, and the square still walks | PASS | square x 58 -> 85 (Jump lifted) -> 109; canvas 640x360 |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by finger; 4 buttons in 3 row(s): Next episode › / Play again / Credits › / Main menu; phone-touch-en-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 17.16 s: [["music",0.98],["music-two",0.21]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; phone-touch-en-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Everything 84.78px / Music 84.78px / Effects 84.78px / Background sound 84.78px / Mute all sound 59.5px; phone-touch-en-07-sound-0.5s.png, phone-touch-en-08-sound-3.5s.png |
| Sound screen (9) | "Background sound" slider moved by touch alone sets its own bus only | PASS | setting 70 -> 20; background gain 0.0754 -> 0.0075 (30% off play); music and effects unchanged; phone-touch-en-09-background-slider.png |
| Sound screen (9) | "Mute all sound" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; phone-touch-en-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Keep playing / Load"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continue / New game / Settings › in 3 row(s); save in episode one; music [{"id":"music","level":0.999461572577266}], background [{"id":"wind","level":0.999461572577266}]; phone-touch-en-11-menu-with-continue.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Small phone 640x360 sideways (Pixel 5), touch, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (es) and flashing-lights screens pass by touch | PASS | menu reached by touch |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 2 row(s): Juego nuevo / Ajustes › / Traer una partida; phone-touch-es-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 99,285 442x63 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.999786610463383}], background [{"id":"wind","level":0.999786610463383}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pausa" | PASS | aria-label "Pausa" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 154,263 364x85 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 95 -> 313, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; phone-touch-es-02-play-0.5s.png, phone-touch-es-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Volver a intentar / Menú principal; sounds started 2 -> 2; phone-touch-es-04-lose.png |
| Touch (15) | on-screen controls 8 px or more apart, from the edges and the pause button | PASS | 2 pads, every gap 8 px or more |
| Touch (13) | a finger 12 px past Jump presses Jump; the square does not walk to it | PASS | under the finger: CANVAS; Jump held, jumping 0 -> 11; square stayed at 40,170 |
| Touch (16) | holding the picture, a second finger presses and lifts Jump, and the square still walks | PASS | square x 58 -> 85 (Jump lifted) -> 109; canvas 640x360 |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by finger; 4 buttons in 3 row(s): Siguiente episodio › / Jugar otra vez / Créditos › / Menú principal; phone-touch-es-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 17.92 s: [["music",0.97],["music-two",0.23]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; phone-touch-es-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Todo 84.78px / Música 84.78px / Efectos 84.78px / Sonido de fondo 84.78px / Silenciar todo 59.5px; phone-touch-es-07-sound-0.5s.png, phone-touch-es-08-sound-3.5s.png |
| Sound screen (9) | "Sonido de fondo" slider moved by touch alone sets its own bus only | PASS | setting 70 -> 20; background gain 0.0754 -> 0.0075 (30% off play); music and effects unchanged; phone-touch-es-09-background-slider.png |
| Sound screen (9) | "Silenciar todo" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; phone-touch-es-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Seguir jugando / Cargar"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continuar / Juego nuevo / Ajustes › in 3 row(s); save in episode one; music [{"id":"music","level":0.9995566843700359}], background [{"id":"wind","level":0.9995566843700359}]; phone-touch-es-11-menu-with-continue.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Tablet 1080x810 sideways (iPad gen 7 profile on Chromium), touch, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (en) and flashing-lights screens pass by touch | PASS | menu reached by touch |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 3 row(s): New game / Settings › / Bring in a save; tablet-touch-en-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 267,718 546x78 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.999786610463383}], background [{"id":"wind","level":0.999786610463383}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pause" | PASS | aria-label "Pause" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 289,718 546x78 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 96 -> 317, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; tablet-touch-en-02-play-0.5s.png, tablet-touch-en-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Try again / Main menu; sounds started 2 -> 2; tablet-touch-en-04-lose.png |
| Touch (15) | on-screen controls 8 px or more apart, from the edges and the pause button | PASS | 2 pads, every gap 8 px or more |
| Touch (13) | a finger 12 px past Jump presses Jump; the square does not walk to it | PASS | under the finger: CANVAS; Jump held, jumping 0 -> 11; square stayed at 40,170 |
| Touch (16) | holding the picture, a second finger presses and lifts Jump, and the square still walks | PASS | square x 58 -> 124 (Jump lifted) -> 151; canvas 1080x608 |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by finger; 4 buttons in 4 row(s): Next episode › / Play again / Credits › / Main menu; tablet-touch-en-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 17.91 s: [["music",0.98],["music-two",0.21]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; tablet-touch-en-06-fade-part-way.png |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Everything 94.38px / Music 94.38px / Effects 94.38px / Background sound 94.38px / Mute all sound 73.5px; tablet-touch-en-07-sound-0.5s.png, tablet-touch-en-08-sound-3.5s.png |
| Sound screen (9) | "Background sound" slider moved by touch alone sets its own bus only | PASS | setting 70 -> 20; background gain 0.0754 -> 0.0075 (30% off play); music and effects unchanged; tablet-touch-en-09-background-slider.png |
| Sound screen (9) | "Mute all sound" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; tablet-touch-en-10-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Keep playing / Load"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continue / New game / Settings › in 3 row(s); save in episode one; music [{"id":"music","level":0.9991208402155505}], background [{"id":"wind","level":0.9991208402155505}]; tablet-touch-en-11-menu-with-continue.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### The example's short box: 640x212, keyboard, notice kept up, English

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (en) and flashing-lights screens pass by keys | PASS | menu reached by keys |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 2 row(s): New game / Settings › / Bring in a save; box-keys-en-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 6,65 96x136 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.9999334086560748}], background [{"id":"wind","level":0.9999334086560748}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pause" | PASS | aria-label "Pause" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 99,137 442x63 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 97 -> 310, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; box-keys-en-02-play-0.5s.png, box-keys-en-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Try again / Main menu; sounds started 2 -> 2; box-keys-en-04-lose.png |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Notice (18) | the "may run slowly" notice covers nothing on win | PASS | notice at 6,65 96x136 covers nothing, no word cut or broken |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by keys; 4 buttons in 3 row(s): Next episode › / Play again / Credits › / Main menu; box-keys-en-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 13.59 s: [["music",0.98],["music-two",0.22]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; box-keys-en-06-fade-part-way.png |
| Notice (18) | the "may run slowly" notice covers nothing on pause | PASS | notice at 6,65 96x136 covers nothing, no word cut or broken |
| Notice (18) | the "may run slowly" notice covers nothing on settings | PASS | notice at 6,65 96x136 covers nothing, no word cut or broken |
| Notice (18) | the "may run slowly" notice covers nothing on sound | PASS | notice at 6,65 96x136 covers nothing, no word cut or broken |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Everything 74.56px / Music 74.56px / Effects 74.56px / Background sound 74.56px / Mute all sound 44px; box-keys-en-07-sound-0.5s.png, box-keys-en-08-sound-3.5s.png |
| Short box (9) | in the 212 px box at least one whole row shows between the title and Back, and Back is in view | PASS | game box 212 px tall; 1 whole row(s) show, the rest scroll; Back in view; box-keys-en-09-sound-in-box.png |
| Sound screen (9) | "Background sound" slider moved by keys alone sets its own bus only | PASS | setting 70 -> 80; background gain 0.0754 -> 0.1194 (30% off play); music and effects unchanged; box-keys-en-10-background-slider.png |
| Sound screen (9) | "Mute all sound" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; box-keys-en-11-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Keep playing / Load"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continue / New game / Settings › in 3 row(s); save in episode one; music [{"id":"music","level":0.9999638662114191}], background [{"id":"wind","level":0.9999638662114191}]; box-keys-en-12-menu-with-continue.png |
| Short box (20, E2) | pause under the can't-keep-saves notice shows its title, the notice and the whole of Resume; every other button reached whole by the arrows | PASS | notice "This device can't keep saves right now. Free some space or leave priva"; Resume whole; reached whole: Save, Load, Settings, Main menu; box-keys-en-13-pause-under-saves-notice.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### The example's short box: 640x212, keyboard, notice kept up, Spanish

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Start | language (es) and flashing-lights screens pass by keys | PASS | menu reached by keys |
| Menu (20) | every menu button whole and in view without scrolling | PASS | 3 buttons in 2 row(s): Juego nuevo / Ajustes › / Traer una partida; box-keys-es-01-menu.png |
| Notice (18) | the "may run slowly" notice covers nothing on the menu | PASS | notice at 6,34 96x167 covers nothing, no word cut or broken |
| Music (1, 4) | New game: the first track fades in and plays alone; the wind plays on its own bus | PASS | music [{"id":"music","level":0.999461572577266}], background [{"id":"wind","level":0.999461572577266}]; sounds started 2 |
| Pause button (19) | the pause button is read as "Pausa" | PASS | aria-label "Pausa" |
| Notice (18) | the "may run slowly" notice covers nothing on play | PASS | notice at 99,137 442x63 covers nothing, no word cut or broken |
| Notice (18) | the pause button can be pressed while the notice shows | PASS | the middle of the pause button is the pause button |
| Play | looks apart: 0.5 s and 3.5 s, the music plays on | PASS | tick 95 -> 308, Time 1; music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; box-keys-es-02-play-0.5s.png, box-keys-es-03-play-3.5s.png |
| Retry (2) | time runs out; the lose screen shows whole; Try again plays episode one with the same track, no new copy | PASS | buttons Volver a intentar / Menú principal; sounds started 2 -> 2; box-keys-es-04-lose.png |
| Save (8) | a save made in episode one, by hand into Save 1 | PASS | Save 1 written in episode "one" (no question) |
| Notice (18) | the "may run slowly" notice covers nothing on win | PASS | notice at 6,34 96x167 covers nothing, no word cut or broken |
| Win (20) | catch the three stars; the win screen shows every button whole | PASS | walked by keys; 4 buttons in 3 row(s): Siguiente episodio › / Jugar otra vez / Créditos › / Menú principal; box-keys-es-05-win.png |
| Music (1) | episode two: its track fades in while the first fades out, both heard part way, then only the new one | PASS | part way at 13.85 s: [["music",0.98],["music-two",0.22]], wind at 1; then music [{"id":"music-two","level":1}], background [{"id":"wind","level":1}]; box-keys-es-06-fade-part-way.png |
| Notice (18) | the "may run slowly" notice covers nothing on pause | PASS | notice at 6,34 96x167 covers nothing, no word cut or broken |
| Notice (18) | the "may run slowly" notice covers nothing on settings | PASS | notice at 6,34 96x167 covers nothing, no word cut or broken |
| Notice (18) | the "may run slowly" notice covers nothing on sound | PASS | notice at 6,34 96x167 covers nothing, no word cut or broken |
| Menus keep it (8) | pause, Settings and Sound keep the same track, no new copy, music at 30% of its slider | PASS | pause: music-two, 6 started, gain 0.0475; settings: music-two, 6 started, gain 0.0475; sound: music-two, 6 started, gain 0.0475 |
| Sound screen (9) | five rows in order, none cut, each 44 px or taller; looks the same 0.5 s and 3.5 s on | PASS | Todo 74.56px / Música 74.56px / Efectos 74.56px / Sonido de fondo 74.56px / Silenciar todo 44px; box-keys-es-07-sound-0.5s.png, box-keys-es-08-sound-3.5s.png |
| Short box (9) | in the 212 px box at least one whole row shows between the title and Back, and Back is in view | PASS | game box 212 px tall; 1 whole row(s) show, the rest scroll; Back in view; box-keys-es-09-sound-in-box.png |
| Sound screen (9) | "Sonido de fondo" slider moved by keys alone sets its own bus only | PASS | setting 70 -> 80; background gain 0.0754 -> 0.1194 (30% off play); music and effects unchanged; box-keys-es-10-background-slider.png |
| Sound screen (9) | "Silenciar todo" silences everything, background too; pressed again it comes back | PASS | master 0 while muted (ok); back to 0.398; box-keys-es-11-muted.png |
| Load (8) | from episode two, loading Save 1 (episode one) fades its track back; one new copy | PASS | episode one (answered "Seguir jugando / Cargar"); music [{"id":"music","level":1}], background [{"id":"wind","level":1}]; sounds started 6 -> 7 |
| Come back (8) | after a reload, Continue plays the track of the episode its save is in | PASS | menu Continuar / Juego nuevo / Ajustes › in 3 row(s); save in episode one; music [{"id":"music","level":0.9997192040638103}], background [{"id":"wind","level":0.9997192040638103}]; box-keys-es-12-menu-with-continue.png |
| Short box (20, E2) | pause under the can't-keep-saves notice shows its title, the notice and the whole of Resume; every other button reached whole by the arrows | PASS | notice "Este dispositivo no puede guardar partidas ahora. Libera espacio o sal"; Seguir jugando whole; reached whole: Guardar, Cargar, Ajustes, Menú principal; box-keys-es-13-pause-under-saves-notice.png |
| Sound (10) | no sound warning in the console on the whole walk | PASS | 6 console warnings/errors, none about sound |

### Music and sounds example, computer 1280x720, keyboard

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Example (23) | cover: the top bar and "Click to try"; nothing plays yet | PASS | top bar "Music and sounds Full screen Mute See the code"; nothing plays; computer-example-01-cover.png |
| Example (23) | Click to try opens the menu with the one-line how-to; its buttons whole, the notice covering nothing (20, 18) | PASS | menu: "Music and sounds Walk between the rooms and listen. Collect stars. New game"; game box 604 px tall, every button whole, notice up true covering nothing; computer-example-02-menu.png |
| Example (23) | New game: the Garden's music and birds play alone; the HUD names the Garden; play looks apart 0.5 s and 3.5 s | PASS | HUD Stars 0 | ♫ Garden | ; music [["garden-music",1]], background [["birds",1]]; tick 92 -> 308; computer-example-03-play-0.5s.png, computer-example-04-play-3.5s.png |
| Example (23) | crossing to the Cave changes the HUD and fades to its music, both heard part way; drips replace birds | PASS | part way: [["garden-music",0.98],["cave-music",0.22]]; then music [["cave-music",1]], background [["drips",1]]; HUD Stars 0 | ♫ Cave | ; computer-example-05-cross-part-way.png |
| Example (3, 23) | crossing back to the Garden resumes its music where it was left | PASS | music [["garden-music",1]], background [["birds",1]]; it picked up 6.89 s in, where it was left (6.89 s; track 16.0 s long) |
| Example (23) | walking onto a star chimes it and counts it (a checkpoint: the Autosave is written) | PASS | Stars 0 -> 1; sounds started 6 -> 9 (the chime), effects playing at most 1; saved in the Cave; computer-example-06-star-chime.png |
| Example (8, 23) | pause keeps the track: the same id, no new copy | PASS | pause: cave-music, sounds started 9 unchanged, music gain 0.0475; computer-example-07-pause.png |
| Example (9, 23) | Sound: four sliders and Mute; Background sound moves its own bus; Mute silences all | PASS | rows Everything / Music / Effects / Background sound / Mute all sound; background gain 0.0754 -> 0.1194, effects unchanged; master 0 while muted, then back; computer-example-08-sound.png, computer-example-09-muted.png |
| Example (8, 23) | after a walk to the other room, Main menu, Continue and the Autosave bring the saved room's music back | PASS | walked to the Garden (garden-music); loaded the Autosave from the Cave: music [["cave-music",1]], background [["drips",1]], room Cave; computer-example-10-your-saves.png |

### Music and sounds example, small phone 640x360 sideways, touch (floating stick)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Example (23) | cover: the top bar and "Click to try"; nothing plays yet | PASS | top bar "Music and sounds"; nothing plays; phone-example-01-cover.png |
| Example (23) | Click to try opens the menu with the one-line how-to; its buttons whole, the notice covering nothing (20, 18) | PASS | menu: "Music and sounds Walk between the rooms and listen. Collect stars. New game"; game box 212 px tall, every button whole, notice up true covering nothing; phone-example-02-menu.png |
| Example (23) | New game: the Garden's music and birds play alone; the HUD names the Garden; play looks apart 0.5 s and 3.5 s | PASS | HUD Stars 0 | ♫ Garden | ; music [["garden-music",1]], background [["birds",1]]; tick 91 -> 307; phone-example-03-play-0.5s.png, phone-example-04-play-3.5s.png |
| Example (14) | a finger mid-left brings the stick under the thumb; held still the square stays | PASS | home 96,175 -> under the thumb 214,179; square still; phone-example-05-stick-under-thumb.png |
| Example (23) | crossing to the Cave changes the HUD and fades to its music, both heard part way; drips replace birds | PASS | part way: [["garden-music",0.97],["cave-music",0.23]]; then music [["cave-music",1]], background [["drips",1]]; HUD Stars 1 | ♫ Cave | ; phone-example-06-cross-part-way.png |
| Example (3, 23) | crossing back to the Garden resumes its music where it was left | PASS | music [["garden-music",1]], background [["birds",1]]; it picked up 7.45 s in, where it was left (7.45 s; track 16.0 s long) |
| Example (23) | walking onto a star chimes it and counts it (a checkpoint: the Autosave is written) | PASS | Stars 1 -> 2; sounds started 7 -> 10 (the chime), effects playing at most 1; saved in the Cave; phone-example-07-star-chime.png |
| Example (8, 23) | pause keeps the track: the same id, no new copy | PASS | pause: cave-music, sounds started 10 unchanged, music gain 0.0475; phone-example-08-pause.png |
| Example (9, 23) | Sound: four sliders and Mute; Background sound moves its own bus; Mute silences all | PASS | rows Everything / Music / Effects / Background sound / Mute all sound; background gain 0.0754 -> 0.0075, effects unchanged; master 0 while muted, then back; phone-example-09-sound.png, phone-example-10-muted.png |
| Example (8, 23) | after a walk to the other room, Main menu, Continue and the Autosave bring the saved room's music back | PASS | walked to the Garden (garden-music); loaded the Autosave from the Cave: music [["cave-music",1]], background [["drips",1]], room Cave; phone-example-11-your-saves.png |
| Example (14) | let go, the stick slides home and the square stands still, 0.5 s and 3 s later | PASS | stick home, square still at 486,51; phone-example-12-let-go-0.5s.png, phone-example-13-let-go-3s.png |

### Music and sounds example, tablet sideways, touch (floating stick)

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Example (23) | cover: the top bar and "Click to try"; nothing plays yet | PASS | top bar "Music and sounds Full screen Mute See the code"; nothing plays; tablet-example-01-cover.png |
| Example (23) | Click to try opens the menu with the one-line how-to; its buttons whole, the notice covering nothing (20, 18) | PASS | menu: "Music and sounds Walk between the rooms and listen. Collect stars. New game"; game box 694 px tall, every button whole, notice up true covering nothing; tablet-example-02-menu.png |
| Example (23) | New game: the Garden's music and birds play alone; the HUD names the Garden; play looks apart 0.5 s and 3.5 s | PASS | HUD Stars 0 | ♫ Garden | ; music [["garden-music",1]], background [["birds",1]]; tick 94 -> 321; tablet-example-03-play-0.5s.png, tablet-example-04-play-3.5s.png |
| Example (14) | a finger mid-left brings the stick under the thumb; held still the square stays | PASS | home 151,573 -> under the thumb 238,460; square still; tablet-example-05-stick-under-thumb.png |
| Example (23) | crossing to the Cave changes the HUD and fades to its music, both heard part way; drips replace birds | PASS | part way: [["garden-music",0.95],["cave-music",0.32]]; then music [["cave-music",1]], background [["drips",1]]; HUD Stars 0 | ♫ Cave | ; tablet-example-06-cross-part-way.png |
| Example (3, 23) | crossing back to the Garden resumes its music where it was left | PASS | music [["garden-music",1]], background [["birds",1]]; it picked up 8.84 s in, where it was left (8.84 s; track 16.0 s long) |
| Example (23) | walking onto a star chimes it and counts it (a checkpoint: the Autosave is written) | PASS | Stars 0 -> 1; sounds started 6 -> 9 (the chime), effects playing at most 1; saved in the Cave; tablet-example-07-star-chime.png |
| Example (8, 23) | pause keeps the track: the same id, no new copy | PASS | pause: cave-music, sounds started 9 unchanged, music gain 0.0475; tablet-example-08-pause.png |
| Example (9, 23) | Sound: four sliders and Mute; Background sound moves its own bus; Mute silences all | PASS | rows Everything / Music / Effects / Background sound / Mute all sound; background gain 0.0754 -> 0.0075, effects unchanged; master 0 while muted, then back; tablet-example-09-sound.png, tablet-example-10-muted.png |
| Example (8, 23) | after a walk to the other room, Main menu, Continue and the Autosave bring the saved room's music back | PASS | walked to the Garden (garden-music); loaded the Autosave from the Cave: music [["cave-music",1]], background [["drips",1]], room Cave; tablet-example-11-your-saves.png |
| Example (14) | let go, the stick slides home and the square stands still, 0.5 s and 3 s later | PASS | stick home, square still at 427,168; tablet-example-12-let-go-0.5s.png, tablet-example-13-let-go-3s.png |

### Site, small phone 640x360 sideways

| Journey (criterion) | Step | Result | Evidence |
|---|---|---|---|
| Site (24) | the examples list has a "Music and sounds" row after "Save and come back", picked on its own page | PASS | rows 6, "Music and sounds" at 6 after "Save and come back"; site-example-01-site-page.png |
| Site (24) | its frame loads the example (the game's box in the Site's frame on this 640x360 page, measured) | PASS | frame https://automata-examples-preview.ruken-beta.workers.dev/music-and-sounds/; game box 332 px tall (the Site's frame is larger than the screen and the page scrolls; the 212 px box is the example's own page at 640x360, walked in the phone run) |
| Site (20) | in the framed box: Click to try, then the menu shows every button whole with the notice covering nothing | PASS | buttons New game whole; notice up true, covers nothing; site-example-02-site-frame-menu.png |
