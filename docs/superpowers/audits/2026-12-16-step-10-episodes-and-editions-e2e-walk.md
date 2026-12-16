**7f6a4c2 PASS**

# Step 10 Episodes and editions: end-to-end walk (SE-1, row 10-w)

- Task: walk every journey step 10 added or changed, at the three sizes and in the example's 212 px box. Commit: this file only.
- Last commit walked: Framework `6fe6b5d` (main, #234), Examples `60f0ec2` (main, #90), Site `38d879a` (main, #179).
- Next step: the wrap-up thread cherry-picks this file. Open decisions: none (the two nits below are queue rows).
- Walker: Opus 5.5, medium, a fresh thread that built nothing. Walked 2026-12-16, 08:10 to 08:45 UTC.

## What was walked

- **The live previews, each read from its deploy run.** Framework test game
  https://automata-framework-preview.ruken-beta.workers.dev/ (preview run on `6fe6b5d`, success 06:42 UTC); the example
  https://automata-examples-preview.ruken-beta.workers.dev/one-more-episode/ (preview run on `60f0ec2`, success 07:47 UTC);
  the Site https://automata-site-preview.ruken-beta.workers.dev/ (preview run on `38d879a`, success 08:03 UTC).
- **The Examples pin against npm's `preview` tag** (`history.md`, Lessons): Examples `package.json` pins
  `@automataframework/{core,2d,shell,tools}` at `0.0.1-preview.217.sha-6fe6b5d`; `npm view @automataframework/shell
  dist-tags` gives `preview: 0.0.1-preview.217.sha-6fe6b5d`. They match: the example runs on the merged S10-1 shell.
- **How.** The container's own Playwright Chromium (`require('playwright')`), driving the pages as a person does: taps
  (`locator.tap`, and a thumb on the drawn stick by touch events) on `small-phone` (Pixel 5, 360 by 640, and sideways 640
  by 360) and `tablet` (iPad gen 7 sizes and touch), clicks and the mouse held on the picture on `computer` (1280 by
  720) and in the 640 by 360 box, keys only (arrows, Tab, Enter, Escape), and a stand-in pad (d-pad, A, B, Start, left
  stick). The square was walked to each star by the same input, closed-loop on the HUD and the square's place.
- **Limits, said plainly.** The tablet is Chromium with an iPad's size and touch, not WebKit: the container has no
  WebKit (CI's tablet piece runs `earlier-save.spec.ts` and `save-cards.spec.ts` on WebKit). The shell's saves were
  seeded into storage before the page opened (a damaged save is a half-written one, as the journeys write it); the
  example's saves were all made by playing, and broken by its own "Break my newest save". Font metrics differ between
  containers; no measure here is a few px from a limit. Graphify's index is at `de83a0f`, before step 10, so it named
  no step 10 file (`graphify_tests_for` on the shell's ask-first part: unresolved); the walk used the feature map
  (`features.md`, "Episodes and editions" and the damaged-save rows 221 to 235) as its list.
- Scripts (container only): `/home/user/se1-tools/` (`example.cjs`, `shell.cjs`, `site.cjs`, `stick.cjs`,
  `pane-keys.cjs`). Every picture and the logs: `/mnt/project-files/step-10-slice-end/walk/`.

## Findings

No Important finding. Every step below is PASS.

1. **Nit (pre-existing in five examples): the drawn touch stick does not walk the square straight on the small
   phone.** UNIT: Examples `examples/core/*/main.ts` `walk()` (one-more-episode, save-and-come-back, change-it-live,
   record-and-replay, move-with-anything). REQUIREMENT: drunk-grandma test (a stick pushed right walks right).
   REASON: a thumb on the drawn stick also counts as "a finger held on the picture", and `isDown('pointer')` wins over
   the stick, so the square heads for the thumb. EVIDENCE (`stick.cjs`, a fresh thumb each push, 500 ms held):
   small phone upright: pushed right, moved x +97.5, y -50.9; up, x +35.3, y -101.8; left, x -33.2, y -65.2; down,
   x +49.9, y +25.8. Tablet: every push true (right x +84.4, y 0; right+down x +67.5, y +67.5). On both, the square
   runs on about 12 ticks (about 36 px) after the thumb lifts (tablet: right ended at x 123 but the next push started
   from 159). Picture: `stick-small-phone-held-right.png`, `ex-small-phone-touch-04-next.png` (first run). The stars
   were still collected by touch at every size. EXPECTED: a touch that started the drawn stick is the stick's, not a
   pointer hold. FIX: a queue row for the five examples' `walk()` (or the shell's floating stick claiming its touch),
   with a journey that pushes the drawn stick right on the small phone and reads y unchanged. Not a step 10 criterion,
   so it does not block.
2. **Nit: keys only, before the game starts, Escape in the pane leaves the focus on the page, and Enter then does
   nothing.** UNIT: Examples `examples/core/one-more-episode/pane.ts` (Escape handler). REQUIREMENT: README "Escape
   hands them back to the game". REASON: before "Click to try" is pressed there is no game to hand the keys to; the
   focus goes to `body`. EVIDENCE (`keys-probe.cjs`): fresh page, focus on "Click to try"; Tab x8 to "Break my newest
   save", Enter, "Nothing is saved yet. Collect a star first."; Escape, focus `BODY`; Enter, still "Click to try"
   (screen `loading`); Tab x2 reaches "Click to try", Enter starts (screen `pick-language`). In play it works
   (`pane-keys.cjs`: Tab x8 to "Standard", ArrowRight held 500 ms in the pane moved the square 0 px; Escape, focus
   `BODY`, ArrowRight held 500 ms moved it 90 px). EXPECTED: Escape before the game starts puts the focus back on
   "Click to try". FIX: in `pane.ts`, on Escape focus `.automata-press-to-start` when it is shown, else blur; one case in
   the example's harness. A keys-only person is not stuck (Tab reaches it), so it does not block.
3. **Note for the design round (not a walk finding):** on the small phone upright the second star (180, 90) sits
   partly under the "Stars" HUD chip (`ex-small-phone-touch-04-next.png` of the first run, before the walker moved to
   the drawn stick); it is still collectable.
- **The pane by pad: N/A, not a FAIL.** The owner chose "Leave it to keys and touch" for step 9's pane (card 03:21 UTC
  12-16), and this pane is the same page code. For the pad-only walk of the question from Continue, the break was
  asked the way the pane asks it (its one storage line, `one-more-episode:break`), then everything after by pad.
- **The earlier save the example offers is the last star's, as its README says.** Leaving the page autosaves before
  the break, so when the break comes the Autosave's earlier save is the save from the last star, not the one before
  it (all six runs: newest and earlier both `stars 5, caught 2` after the break; "Load the earlier save" played that).

## Pictures looked at

Play was looked at twice, 0.5 s and 3.5 s apart, in Morning, in Night and after Continue, at each size (the
`-0.5s` and `-3.5s` pairs). Morning's sky is light blue and Night's dark blue at every size (`-03-morning-*`,
`-05-night-*`); the HUD reads "Stars 3" and "Night" as Night starts, and "Stars 4" after Continue. The question in the
640 by 360 box is whole, with both buttons (`ex-box-mouse-09-question.png`); its look is the design round's.

## Steps

The example's steps, at each size and way, then the shell's, then the Site row. A size's journey is one run from a
first visit (storage empty). "box" is the example at 640 by 360; "small-phone-sideways" is the small phone turned.

| Journey (way) | Size | Step | Result | Evidence |
| --- | --- | --- | --- | --- |
| example-touch | small-phone | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-small-phone-touch-01-cover.png |
| example-touch | small-phone | Click to try, the language, then the menu | PASS | ex-small-phone-touch-02-menu.png |
| example-touch | small-phone | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | small-phone | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-small-phone-touch-03-morning-0.5s.png, ex-small-phone-touch-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | small-phone | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797408998062 |
| example-touch | small-phone | Morning's three stars lead to "Play next episode" | PASS | ex-small-phone-touch-04-next.png: "Episode finished! Next episode: Night Play next episode Main menu" |
| example-touch | small-phone | Night starts with "Stars 3" under another sky | PASS | ex-small-phone-touch-05-night-0.5s.png, ex-small-phone-touch-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-touch | small-phone | after a reload the menu offers Continue | PASS | ex-small-phone-touch-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-touch | small-phone | Continue plays Night with its stars (4: three carried + one) | PASS | ex-small-phone-touch-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | small-phone | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2373 -> 1163 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | small-phone | Continue asks "Autosave is damaged" | PASS | ex-small-phone-touch-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:16 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-touch | small-phone | "Not now" changes nothing | PASS | ex-small-phone-touch-10-not-now.png; screen menu; focus "Continue" |
| example-touch | small-phone | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-small-phone-touch-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-touch | small-phone | after Night, "Coming soon" | PASS | ex-small-phone-touch-08-coming-soon.png: "Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-touch | small-phone | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-small-phone-touch-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-touch | small-phone | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-small-phone-touch-13-standard-refuses.png: "Episode finished! Next episode: Night This episode isn't in your edition of the game. Main menu" |
| example-touch | small-phone | break with nothing saved says why and breaks nothing | PASS | ex-small-phone-touch-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-touch | small-phone | break with one star from the menu says why and breaks nothing | PASS | ex-small-phone-touch-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-touch | small-phone | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-touch | tablet | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-tablet-touch-01-cover.png |
| example-touch | tablet | Click to try, the language, then the menu | PASS | ex-tablet-touch-02-menu.png |
| example-touch | tablet | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | tablet | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-tablet-touch-03-morning-0.5s.png, ex-tablet-touch-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | tablet | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797410522809 |
| example-touch | tablet | Morning's three stars lead to "Play next episode" | PASS | ex-tablet-touch-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-touch | tablet | Night starts with "Stars 3" under another sky | PASS | ex-tablet-touch-05-night-0.5s.png, ex-tablet-touch-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-touch | tablet | after a reload the menu offers Continue | PASS | ex-tablet-touch-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-touch | tablet | Continue plays Night with its stars (4: three carried + one) | PASS | ex-tablet-touch-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | tablet | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2364 -> 1190 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | tablet | Continue asks "Autosave is damaged" | PASS | ex-tablet-touch-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:42 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-touch | tablet | "Not now" changes nothing | PASS | ex-tablet-touch-10-not-now.png; screen menu; focus "Continue" |
| example-touch | tablet | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-tablet-touch-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-touch | tablet | after Night, "Coming soon" | PASS | ex-tablet-touch-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-touch | tablet | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-tablet-touch-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-touch | tablet | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-tablet-touch-13-standard-refuses.png: "Morning Episode finished! Next episode: Night This episode isn't in your edition of the game. Main menu" |
| example-touch | tablet | break with nothing saved says why and breaks nothing | PASS | ex-tablet-touch-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-touch | tablet | break with one star from the menu says why and breaks nothing | PASS | ex-tablet-touch-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-touch | tablet | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-mouse | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-mouse-01-cover.png |
| example-mouse | computer | Click to try, the language, then the menu | PASS | ex-computer-mouse-02-menu.png |
| example-mouse | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-mouse-03-morning-0.5s.png, ex-computer-mouse-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797410700264 |
| example-mouse | computer | Morning's three stars lead to "Play next episode" | PASS | ex-computer-mouse-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-mouse | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-mouse-05-night-0.5s.png, ex-computer-mouse-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-mouse | computer | after a reload the menu offers Continue | PASS | ex-computer-mouse-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-mouse | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-mouse-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2369 -> 1198 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-mouse-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:45 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-mouse | computer | "Not now" changes nothing | PASS | ex-computer-mouse-10-not-now.png; screen menu; focus "Continue" |
| example-mouse | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-mouse-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-mouse | computer | after Night, "Coming soon" | PASS | ex-computer-mouse-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-mouse | computer | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-computer-mouse-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-mouse | computer | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-computer-mouse-13-standard-refuses.png: "Morning Episode finished! Next episode: Night This episode isn't in your edition of the game. Main menu" |
| example-mouse | computer | break with nothing saved says why and breaks nothing | PASS | ex-computer-mouse-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-mouse | computer | break with one star from the menu says why and breaks nothing | PASS | ex-computer-mouse-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-mouse | computer | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-mouse | box | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-box-mouse-01-cover.png |
| example-mouse | box | Click to try, the language, then the menu | PASS | ex-box-mouse-02-menu.png |
| example-mouse | box | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | box | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-box-mouse-03-morning-0.5s.png, ex-box-mouse-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | box | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797409062961 |
| example-mouse | box | Morning's three stars lead to "Play next episode" | PASS | ex-box-mouse-04-next.png: "Episode finished! Next episode: Night Play next episode Main menu" |
| example-mouse | box | Night starts with "Stars 3" under another sky | PASS | ex-box-mouse-05-night-0.5s.png, ex-box-mouse-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-mouse | box | after a reload the menu offers Continue | PASS | ex-box-mouse-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-mouse | box | Continue plays Night with its stars (4: three carried + one) | PASS | ex-box-mouse-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | box | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2372 -> 1193 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | box | Continue asks "Autosave is damaged" | PASS | ex-box-mouse-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:18 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-mouse | box | "Not now" changes nothing | PASS | ex-box-mouse-10-not-now.png; screen menu; focus "Continue" |
| example-mouse | box | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-box-mouse-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-mouse | box | after Night, "Coming soon" | PASS | ex-box-mouse-08-coming-soon.png: "Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-mouse | box | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-box-mouse-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-mouse | box | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-box-mouse-13-standard-refuses.png: "Episode finished! Next episode: Night This episode isn't in your edition of the game. Main menu" |
| example-mouse | box | break with nothing saved says why and breaks nothing | PASS | ex-box-mouse-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-mouse | box | break with one star from the menu says why and breaks nothing | PASS | ex-box-mouse-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-mouse | box | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-keys | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-keys-01-cover.png |
| example-keys | computer | Click to try, the language, then the menu | PASS | ex-computer-keys-02-menu.png |
| example-keys | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-keys | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-keys-03-morning-0.5s.png, ex-computer-keys-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-keys | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797409933431 |
| example-keys | computer | Morning's three stars lead to "Play next episode" | PASS | ex-computer-keys-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-keys | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-keys-05-night-0.5s.png, ex-computer-keys-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-keys | computer | after a reload the menu offers Continue | PASS | ex-computer-keys-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-keys | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-keys-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-keys | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2164 -> 1164 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-keys | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-keys-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:32 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-keys | computer | "Not now" changes nothing | PASS | ex-computer-keys-10-not-now.png; screen menu; focus "Continue" |
| example-keys | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-keys-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-keys | computer | after Night, "Coming soon" | PASS | ex-computer-keys-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-keys | computer | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-computer-keys-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-keys | computer | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-computer-keys-13-standard-refuses.png: "Morning Episode finished! Next episode: Night This episode isn't in your edition of the game. Main menu" |
| example-keys | computer | break with nothing saved says why and breaks nothing | PASS | ex-computer-keys-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "Break my newest save" |
| example-keys | computer | break with one star from the menu says why and breaks nothing | PASS | ex-computer-keys-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-keys | computer | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-pad | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-pad-01-cover.png |
| example-pad | computer | Click to try, the language, then the menu | PASS | ex-computer-pad-02-menu.png |
| example-pad | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-pad | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-pad-03-morning-0.5s.png, ex-computer-pad-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-pad | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797409984995 |
| example-pad | computer | Morning's three stars lead to "Play next episode" | PASS | ex-computer-pad-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-pad | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-pad-05-night-0.5s.png, ex-computer-pad-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-pad | computer | after a reload the menu offers Continue | PASS | ex-computer-pad-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-pad | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-pad-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-pad | computer | the pane by pad | PASS | N/A (not a FAIL): owner card 03:21 UTC 12-16 "Leave it to keys and touch" for step 9's pane, same page code; the break below is asked the way the pane asks it (its storage line) to walk the question by pad |
| example-pad | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2318 -> 1103 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-pad | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-pad-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:33 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-pad | computer | "Not now" changes nothing | PASS | ex-computer-pad-10-not-now.png; screen menu; focus "Continue" |
| example-pad | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-pad-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-pad | computer | after Night, "Coming soon" | PASS | ex-computer-pad-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| shell-touch | small-phone | the test game opens to its menu | PASS | sh-small-phone-touch-01-menu.png |
| shell-touch | small-phone | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-small-phone-touch-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:24 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-touch | small-phone | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-touch | small-phone | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-touch | small-phone | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-small-phone-touch-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:21 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-touch | small-phone | "Not now" changes nothing and gives the focus back to the card | PASS | sh-small-phone-touch-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-touch | small-phone | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-small-phone-touch-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-touch | small-phone | deleting a damaged save asks first | PASS | sh-small-phone-touch-06-delete-question.png: {"title":"Delete Save 3?","body":"You can't get it back.","buttons":["Keep it","Delete"],"main":"Keep it"} |
| shell-touch | small-phone | …then it is gone (and its earlier key too) | PASS | sh-small-phone-touch-07-deleted.png; keys automata:test-game:save:1, automata:test-game:save:2, automata:test-game:save:auto |
| shell-touch | small-phone | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-small-phone-touch-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | small-phone | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | small-phone | saving over the damaged Save 1 asks first | PASS | sh-small-phone-touch-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-touch | small-phone | …then Save 1 holds the new save and its earlier save stays | PASS | sh-small-phone-touch-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:27 AM"; earlier kept: true |
| shell-touch | small-phone-sideways | the test game opens to its menu | PASS | sh-small-phone-sideways-touch-01-menu.png |
| shell-touch | small-phone-sideways | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-small-phone-sideways-touch-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:25 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-touch | small-phone-sideways | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-touch | small-phone-sideways | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-touch | small-phone-sideways | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-small-phone-sideways-touch-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:22 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-touch | small-phone-sideways | "Not now" changes nothing and gives the focus back to the card | PASS | sh-small-phone-sideways-touch-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-touch | small-phone-sideways | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-small-phone-sideways-touch-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-touch | small-phone-sideways | deleting a damaged save asks first | PASS | sh-small-phone-sideways-touch-06-delete-question.png: {"title":"Delete Save 3?","body":"You can't get it back.","buttons":["Keep it","Delete"],"main":"Keep it"} |
| shell-touch | small-phone-sideways | …then it is gone (and its earlier key too) | PASS | sh-small-phone-sideways-touch-07-deleted.png; keys automata:test-game:save:1, automata:test-game:save:2, automata:test-game:save:auto |
| shell-touch | small-phone-sideways | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-small-phone-sideways-touch-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | small-phone-sideways | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | small-phone-sideways | saving over the damaged Save 1 asks first | PASS | sh-small-phone-sideways-touch-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-touch | small-phone-sideways | …then Save 1 holds the new save and its earlier save stays | PASS | sh-small-phone-sideways-touch-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:28 AM"; earlier kept: true |
| shell-touch | tablet | the test game opens to its menu | PASS | sh-tablet-touch-01-menu.png |
| shell-touch | tablet | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-tablet-touch-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:26 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-touch | tablet | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-touch | tablet | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-touch | tablet | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-tablet-touch-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:23 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-touch | tablet | "Not now" changes nothing and gives the focus back to the card | PASS | sh-tablet-touch-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-touch | tablet | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-tablet-touch-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-touch | tablet | deleting a damaged save asks first | PASS | sh-tablet-touch-06-delete-question.png: {"title":"Delete Save 3?","body":"You can't get it back.","buttons":["Keep it","Delete"],"main":"Keep it"} |
| shell-touch | tablet | …then it is gone (and its earlier key too) | PASS | sh-tablet-touch-07-deleted.png; keys automata:test-game:save:1, automata:test-game:save:2, automata:test-game:save:auto |
| shell-touch | tablet | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-tablet-touch-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | tablet | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-touch | tablet | saving over the damaged Save 1 asks first | PASS | sh-tablet-touch-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-touch | tablet | …then Save 1 holds the new save and its earlier save stays | PASS | sh-tablet-touch-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:28 AM"; earlier kept: true |
| shell-mouse | computer | the test game opens to its menu | PASS | sh-computer-mouse-01-menu.png |
| shell-mouse | computer | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-computer-mouse-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:17 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-mouse | computer | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-mouse | computer | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-mouse | computer | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-computer-mouse-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:14 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-mouse | computer | "Not now" changes nothing and gives the focus back to the card | PASS | sh-computer-mouse-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-mouse | computer | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-computer-mouse-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-mouse | computer | deleting a damaged save asks first | PASS | sh-computer-mouse-06-delete-question.png: {"title":"Delete Save 3?","body":"You can't get it back.","buttons":["Keep it","Delete"],"main":"Keep it"} |
| shell-mouse | computer | …then it is gone (and its earlier key too) | PASS | sh-computer-mouse-07-deleted.png; keys automata:test-game:save:1, automata:test-game:save:2, automata:test-game:save:auto |
| shell-mouse | computer | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-computer-mouse-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-mouse | computer | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-mouse | computer | saving over the damaged Save 1 asks first | PASS | sh-computer-mouse-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-mouse | computer | …then Save 1 holds the new save and its earlier save stays | PASS | sh-computer-mouse-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:19 AM"; earlier kept: true |
| shell-keys | computer | the test game opens to its menu | PASS | sh-computer-keys-01-menu.png |
| shell-keys | computer | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-computer-keys-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:17 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-keys | computer | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-keys | computer | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-keys | computer | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-computer-keys-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:14 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-keys | computer | "Not now" changes nothing and gives the focus back to the card | PASS | sh-computer-keys-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-keys | computer | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-computer-keys-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-keys | computer | deleting a damaged save asks first | PASS | sh-computer-keys-06-delete-question.png: {"title":"Delete Save 3?","body":"You can't get it back.","buttons":["Keep it","Delete"],"main":"Keep it"} |
| shell-keys | computer | …then it is gone (and its earlier key too) | PASS | sh-computer-keys-07-deleted.png; keys automata:test-game:save:1, automata:test-game:save:2, automata:test-game:save:auto |
| shell-keys | computer | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-computer-keys-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-keys | computer | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-keys | computer | saving over the damaged Save 1 asks first | PASS | sh-computer-keys-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-keys | computer | …then Save 1 holds the new save and its earlier save stays | PASS | sh-computer-keys-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:20 AM"; earlier kept: true |
| shell-pad | computer | the test game opens to its menu | PASS | sh-computer-pad-01-menu.png |
| shell-pad | computer | "Your saves": the damaged Autosave says so, and that an earlier save is kept; it can be pressed | PASS | sh-computer-pad-02-your-saves.png: [{"words":"Autosave This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 Stars 1 · Under 1 min played Today 8:25 AM","disabled":false},{"words":"Save 1 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":true}] |
| shell-pad | computer | …beside a newer-version save, which says so apart and cannot be pressed | PASS | {"words":"Save 1 From a newer version of the game","disabled":true} |
| shell-pad | computer | …and a damaged save with nothing earlier says only "This save is damaged." and cannot be played | PASS | {"words":"Save 3 This save is damaged.","disabled":true} |
| shell-pad | computer | pressing it asks "Autosave is damaged / Load the save from before it?", the main button first and focused | PASS | sh-computer-pad-03-question-from-list.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 8:22 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| shell-pad | computer | "Not now" changes nothing and gives the focus back to the card | PASS | sh-computer-pad-04-not-now.png; storage same: true; focus "Autosave This save is damaged. An earlier save is kept." |
| shell-pad | computer | "Load the earlier save" plays it as it was saved (score 2), and the slot holds it again | PASS | sh-computer-pad-05-earlier-played-0.5s.png; score 2; auto is the earlier text: true; :before gone |
| shell-pad | computer | "Save your game": Save 1 damaged with an earlier save says so and can be saved over | PASS | sh-computer-pad-08-save-your-game.png: [{"words":"Save 1 This save is damaged. An earlier save is kept.","disabled":false},{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-pad | computer | …Save 3 damaged alone says "This save is damaged." and can be saved over; Save 2 (newer version) cannot | PASS | [{"words":"Save 2 From a newer version of the game","disabled":true},{"words":"Save 3 This save is damaged.","disabled":false}] |
| shell-pad | computer | saving over the damaged Save 1 asks first | PASS | sh-computer-pad-09-save-over.png: {"title":"Save over Save 1?","body":"What is in it now will be gone.","buttons":["Keep it","Save over it"],"main":"Keep it"} |
| shell-pad | computer | …then Save 1 holds the new save and its earlier save stays | PASS | sh-computer-pad-10-saved-over.png; card "Save 1 Stars 0 · Under 1 min played Today 8:27 AM"; earlier kept: true |
| site-row | small-phone | the examples list has the "One more episode" row and its frame loads (its "try" cover shows) | PASS | site-small-phone-row.png; frame https://automata-examples-preview.ruken-beta.workers.dev/one-more-episode/ |
| site-row | tablet | the examples list has the "One more episode" row and its frame loads (its "try" cover shows) | PASS | site-tablet-row.png; frame https://automata-examples-preview.ruken-beta.workers.dev/one-more-episode/ |
| site-row | computer | the examples list has the "One more episode" row and its frame loads (its "try" cover shows) | PASS | site-computer-row.png; frame https://automata-examples-preview.ruken-beta.workers.dev/one-more-episode/ |
| example-keys (pane in play) | computer | Tab reaches the pane in play; keys there are the pane's | PASS | pane-keys.cjs: Tab x8 to "Standard"; ArrowRight held 500 ms moved the square 0 px; ex-computer-keys-20-pane-focused-in-play.png |
| example-keys (pane in play) | computer | Escape hands the keys back to the game | PASS | focus BODY after Escape; ArrowRight held 500 ms moved the square 90 px; ex-computer-keys-21-after-escape-moved.png |

## Rerun at Framework 7f6a4c2 and Examples ff447b0

- Old line 1: **6fe6b5d PASS**
- Task: rerun the journeys the design round's fixes touch. Commit: this file only. Next step: the wrap-up thread
  cherry-picks it. Open decisions: none. Walked 2026-12-16, 11:33 to 11:50 UTC.
- **What changed and where it was walked.** Framework #238 merged = `7f6a4c2` (the next-episode screen: "Next episode:
  Night" as one line, the refusal "Not in your edition.", Main menu kept in view); main preview run on `7f6a4c2`,
  success 10:10 UTC. Examples #91 head `ff447b0` (the stars moved clear of the HUD chips; the edition buttons stack in a
  narrow pane), walked on its preview https://pr-91-automata-examples-preview.ruken-beta.workers.dev/one-more-episode/
  (preview run on `ff447b0`, success 10:56 UTC). #91 merged as `822c94c`; between `ff447b0` and `822c94c` only docs,
  `REVIEW.md`, the queue, owner-rules and `.claude/kit/differences.json` changed (`git diff --stat`), no product file.
- **The pin against npm's `preview` tag.** Examples `package.json` at `822c94c` pins `@automataframework/*` at
  `0.0.1-preview.219.sha-7f6a4c2`; `npm view @automataframework/shell dist-tags.preview` gives the same. They match.
- **Journeys rerun:** every example journey above, at the four sizes and by touch, mouse, keys only and pad (the
  example is where both fixes show: its next-episode screen is the shell's). The shell's damaged card and question and
  the Site row were not touched by either fix and keep their steps above.
- **Result: 110 steps, all PASS.** The Standard refusal now reads "Next episode: Night Not in your edition." with no
  button that plays Night (`next items []`); Deluxe still offers "Play next episode".
- **Finding 1 corrected (still a Nit, pre-existing, now in the Framework shell, not the examples).** On the small phone
  the walker's thumb, put down a little off the drawn stick, first finished Morning by luck (before the fix) and then
  stuck at the top edge (after the stars moved). A finger held still on the picture (`finger.cjs`) at game (300, 256)
  ran the square on past it (x 40 -> 402 in 2 s, still going); at (100, 120) it ran the square up into the top edge;
  on the tablet the same holds moved nothing. The cause is the shell's floating stick, not `isDown('pointer')`:
  `packages/shell/src/features/touch-controls/floating.ts` `stickTakes()` gives a finger to the stick at its home when
  it lands within twice the stick's radius of the home, and on the small phone's 360 by 202 picture that ring covers
  most of the left half, so the stick stays where it is drawn and a thumb put down near it pushes from the home's
  middle, off-line. With the thumb put on the drawn stick itself (its home, 0.24 across and 0.75 down the picture)
  every touch journey passes (`ex-small-phone-touch-r2-*`). EXPECTED: on a small picture, a thumb put down near the
  stick moves the stick under it. FIX: a Framework queue row (shrink the near-miss ring with the box, or float the
  stick for any finger on its half), with a journey that puts a thumb 40 px off the home on the small phone and pushes
  right with y unchanged. It does not block step 10.

| Journey (way) | Size | Step | Result | Evidence |
| --- | --- | --- | --- | --- |
| example-touch | small-phone | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-small-phone-touch-r2-01-cover.png |
| example-touch | small-phone | Click to try, the language, then the menu | PASS | ex-small-phone-touch-r2-02-menu.png |
| example-touch | small-phone | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | small-phone | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-small-phone-touch-r2-03-morning-0.5s.png, ex-small-phone-touch-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | small-phone | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797421633760 |
| example-touch | small-phone | Morning's three stars lead to the next episode (Night) to play | PASS | ex-small-phone-touch-r2-04-next.png: "Episode finished! Next episode: Night Play next episode Main menu" |
| example-touch | small-phone | Night starts with "Stars 3" under another sky | PASS | ex-small-phone-touch-r2-05-night-0.5s.png, ex-small-phone-touch-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-touch | small-phone | after a reload the menu offers Continue | PASS | ex-small-phone-touch-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-touch | small-phone | Continue plays Night with its stars (4: three carried + one) | PASS | ex-small-phone-touch-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | small-phone | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2346 -> 1185 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | small-phone | Continue asks "Autosave is damaged" | PASS | ex-small-phone-touch-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:47 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-touch | small-phone | "Not now" changes nothing | PASS | ex-small-phone-touch-r2-10-not-now.png; screen menu; focus "Continue" |
| example-touch | small-phone | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-small-phone-touch-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-touch | small-phone | after Night, "Coming soon" | PASS | ex-small-phone-touch-r2-08-coming-soon.png: "Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-touch | small-phone | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-small-phone-touch-r2-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-touch | small-phone | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-small-phone-touch-r2-13-standard-refuses.png: "Episode finished! Next episode: Night Not in your edition. Main menu"; next items [] |
| example-touch | small-phone | break with nothing saved says why and breaks nothing | PASS | ex-small-phone-touch-r2-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-touch | small-phone | break with one star from the menu says why and breaks nothing | PASS | ex-small-phone-touch-r2-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-touch | small-phone | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-touch | tablet | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-tablet-touch-r2-01-cover.png |
| example-touch | tablet | Click to try, the language, then the menu | PASS | ex-tablet-touch-r2-02-menu.png |
| example-touch | tablet | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | tablet | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-tablet-touch-r2-03-morning-0.5s.png, ex-tablet-touch-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-touch | tablet | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797421052739 |
| example-touch | tablet | Morning's three stars lead to the next episode (Night) to play | PASS | ex-tablet-touch-r2-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-touch | tablet | Night starts with "Stars 3" under another sky | PASS | ex-tablet-touch-r2-05-night-0.5s.png, ex-tablet-touch-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-touch | tablet | after a reload the menu offers Continue | PASS | ex-tablet-touch-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-touch | tablet | Continue plays Night with its stars (4: three carried + one) | PASS | ex-tablet-touch-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | tablet | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2345 -> 1158 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-touch | tablet | Continue asks "Autosave is damaged" | PASS | ex-tablet-touch-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:38 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-touch | tablet | "Not now" changes nothing | PASS | ex-tablet-touch-r2-10-not-now.png; screen menu; focus "Continue" |
| example-touch | tablet | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-tablet-touch-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-touch | tablet | after Night, "Coming soon" | PASS | ex-tablet-touch-r2-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-touch | tablet | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-tablet-touch-r2-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-touch | tablet | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-tablet-touch-r2-13-standard-refuses.png: "Morning Episode finished! Next episode: Night Not in your edition. Main menu"; next items [] |
| example-touch | tablet | break with nothing saved says why and breaks nothing | PASS | ex-tablet-touch-r2-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-touch | tablet | break with one star from the menu says why and breaks nothing | PASS | ex-tablet-touch-r2-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-touch | tablet | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-mouse | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-mouse-r2-01-cover.png |
| example-mouse | computer | Click to try, the language, then the menu | PASS | ex-computer-mouse-r2-02-menu.png |
| example-mouse | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-mouse-r2-03-morning-0.5s.png, ex-computer-mouse-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797420853044 |
| example-mouse | computer | Morning's three stars lead to the next episode (Night) to play | PASS | ex-computer-mouse-r2-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-mouse | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-mouse-r2-05-night-0.5s.png, ex-computer-mouse-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-mouse | computer | after a reload the menu offers Continue | PASS | ex-computer-mouse-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-mouse | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-mouse-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2373 -> 1157 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-mouse-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:34 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-mouse | computer | "Not now" changes nothing | PASS | ex-computer-mouse-r2-10-not-now.png; screen menu; focus "Continue" |
| example-mouse | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-mouse-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-mouse | computer | after Night, "Coming soon" | PASS | ex-computer-mouse-r2-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-mouse | computer | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-computer-mouse-r2-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-mouse | computer | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-computer-mouse-r2-13-standard-refuses.png: "Morning Episode finished! Next episode: Night Not in your edition. Main menu"; next items [] |
| example-mouse | computer | break with nothing saved says why and breaks nothing | PASS | ex-computer-mouse-r2-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-mouse | computer | break with one star from the menu says why and breaks nothing | PASS | ex-computer-mouse-r2-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-mouse | computer | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-mouse | box | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-box-mouse-r2-01-cover.png |
| example-mouse | box | Click to try, the language, then the menu | PASS | ex-box-mouse-r2-02-menu.png |
| example-mouse | box | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | box | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-box-mouse-r2-03-morning-0.5s.png, ex-box-mouse-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-mouse | box | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797420907253 |
| example-mouse | box | Morning's three stars lead to the next episode (Night) to play | PASS | ex-box-mouse-r2-04-next.png: "Episode finished! Next episode: Night Play next episode Main menu" |
| example-mouse | box | Night starts with "Stars 3" under another sky | PASS | ex-box-mouse-r2-05-night-0.5s.png, ex-box-mouse-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-mouse | box | after a reload the menu offers Continue | PASS | ex-box-mouse-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-mouse | box | Continue plays Night with its stars (4: three carried + one) | PASS | ex-box-mouse-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | box | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2374 -> 1101 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-mouse | box | Continue asks "Autosave is damaged" | PASS | ex-box-mouse-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:35 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-mouse | box | "Not now" changes nothing | PASS | ex-box-mouse-r2-10-not-now.png; screen menu; focus "Continue" |
| example-mouse | box | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-box-mouse-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-mouse | box | after Night, "Coming soon" | PASS | ex-box-mouse-r2-08-coming-soon.png: "Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-mouse | box | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-box-mouse-r2-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-mouse | box | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-box-mouse-r2-13-standard-refuses.png: "Episode finished! Next episode: Night Not in your edition. Main menu"; next items [] |
| example-mouse | box | break with nothing saved says why and breaks nothing | PASS | ex-box-mouse-r2-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "" |
| example-mouse | box | break with one star from the menu says why and breaks nothing | PASS | ex-box-mouse-r2-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-mouse | box | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-keys | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-keys-r2-01-cover.png |
| example-keys | computer | Click to try, the language, then the menu | PASS | ex-computer-keys-r2-02-menu.png |
| example-keys | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-keys | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-keys-r2-03-morning-0.5s.png, ex-computer-keys-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-keys | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797420959824 |
| example-keys | computer | Morning's three stars lead to the next episode (Night) to play | PASS | ex-computer-keys-r2-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-keys | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-keys-r2-05-night-0.5s.png, ex-computer-keys-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-keys | computer | after a reload the menu offers Continue | PASS | ex-computer-keys-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-keys | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-keys-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-keys | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2345 -> 1172 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-keys | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-keys-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:36 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-keys | computer | "Not now" changes nothing | PASS | ex-computer-keys-r2-10-not-now.png; screen menu; focus "Continue" |
| example-keys | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-keys-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-keys | computer | after Night, "Coming soon" | PASS | ex-computer-keys-r2-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
| example-keys | computer | picking Standard starts the page again as Standard and keeps the saves | PASS | ex-computer-keys-r2-12-standard-menu.png; saves automata:one-more-episode:save:auto |
| example-keys | computer | as Standard, after Morning: "This episode isn't in your edition", no Play | PASS | ex-computer-keys-r2-13-standard-refuses.png: "Morning Episode finished! Next episode: Night Not in your edition. Main menu"; next items [] |
| example-keys | computer | break with nothing saved says why and breaks nothing | PASS | ex-computer-keys-r2-14-nothing-saved.png: "Nothing is saved yet. Collect a star first."; focus "Break my newest save" |
| example-keys | computer | break with one star from the menu says why and breaks nothing | PASS | ex-computer-keys-r2-15-one-star.png: "Nothing was broken. Collect one more star first, so there is an earlier save to go back to."; keys automata:one-more-episode:save:auto |
| example-keys | computer | …and Continue still plays that save | PASS | {"episode":"morning","stars":1,"caught":1,"episodeName":"Morning"} |
| example-pad | computer | first visit opens as Deluxe (Deluxe pressed in the pane) | PASS | ex-computer-pad-r2-01-cover.png |
| example-pad | computer | Click to try, the language, then the menu | PASS | ex-computer-pad-r2-02-menu.png |
| example-pad | computer | New game starts Morning | PASS | {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-pad | computer | Morning in play, looked at 0.5 s and 3.5 s | PASS | ex-computer-pad-r2-03-morning-0.5s.png, ex-computer-pad-r2-03-morning-3.5s.png; HUD state {"episode":"morning","stars":0,"caught":0,"episodeName":"Morning"} |
| example-pad | computer | a star autosaves (the Autosave holds the star) | PASS | auto savedAt 1797421011256 |
| example-pad | computer | Morning's three stars lead to the next episode (Night) to play | PASS | ex-computer-pad-r2-04-next.png: "Morning Episode finished! Next episode: Night Play next episode Main menu" |
| example-pad | computer | Night starts with "Stars 3" under another sky | PASS | ex-computer-pad-r2-05-night-0.5s.png, ex-computer-pad-r2-05-night-3.5s.png; HUD "Stars 3 Night"; state {"episode":"night","stars":3,"caught":0,"episodeName":"Night"} |
| example-pad | computer | after a reload the menu offers Continue | PASS | ex-computer-pad-r2-06-menu-continue.png: "One more episode Collect three stars to finish an episode. Your stars come with you into the next on" |
| example-pad | computer | Continue plays Night with its stars (4: three carried + one) | PASS | ex-computer-pad-r2-07-continued-0.5s.png; {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-pad | computer | the pane by pad | PASS | N/A (not a FAIL): owner card 03:21 UTC 12-16 "Leave it to keys and touch" for step 9's pane, same page code; the break below is asked the way the pane asks it (its storage line) to walk the question by pad |
| example-pad | computer | "Break my newest save" from play starts the page again and cuts the Autosave | PASS | auto 2337 -> 1094 chars; newest {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}, earlier {"episode":"night","stars":4,"caught":1,"episodeName":"Night"} |
| example-pad | computer | Continue asks "Autosave is damaged" | PASS | ex-computer-pad-r2-09-question.png: {"title":"Autosave is damaged","body":"Load the save from before it? Saved Today 11:37 AM","buttons":["Load the earlier save","Not now"],"main":"Load the earlier save"}; focus "Load the earlier save" |
| example-pad | computer | "Not now" changes nothing | PASS | ex-computer-pad-r2-10-not-now.png; screen menu; focus "Continue" |
| example-pad | computer | "Load the earlier save" plays on from the earlier save (the last star's) | PASS | ex-computer-pad-r2-11-earlier-played.png; now {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; earlier kept {"episode":"night","stars":5,"caught":2,"episodeName":"Night"}; before the page left {"episode":"night","stars":5,"caught":2,"episodeName":"Night"} |
| example-pad | computer | after Night, "Coming soon" | PASS | ex-computer-pad-r2-08-coming-soon.png: "Night Episode finished! Next episode: Winter Coming soon. Check back later! Main menu" |
