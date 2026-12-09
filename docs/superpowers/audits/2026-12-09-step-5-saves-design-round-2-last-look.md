# Step 5 Saves: design round, last look (round 2)

- Current task: last look at the design round fixes on pull request #173 (slice end SE-2, `visual-check` step 3).
- Last commit: this file, on `claude/project-thread-dpmcbk` (audit only; round 1 is f550a0b).
- Next step: the builder cherry-picks this file onto #173; I then say PASS in words on the new head.
- Open decisions: none.

**4771372 PASS**

Judged: Framework `4771372` (pull request #173, base `86f838c`; fixes `eee415c` F1 and `4771372` F2, F3, F6), on
its preview `https://pr-173-automata-framework-preview.ruken-beta.workers.dev/`, 2026-12-09 about 02:05 to 02:20 UTC.
Round 1: `2026-12-09-step-5-saves-design-round.md`, "86f838c FAIL: 2 important".

## What was looked at

- The fix diff `86f838c..4771372`, 7 files: `Dialog.svelte`, `Shell.svelte`, `SaveCard.svelte`, `Screen.svelte`,
  `theme/classes.ts`, `save-cards.spec.ts`, `saves.spec.ts`. The two tests were made harder, not weaker:
  `layoutProblems` now also fails on a word broken over two lines and on an upright card taller than half its list;
  the new journey holds both answers of all four questions in view in a short box.
- 149 new pictures of the test game at the fix head, every one looked at: small phone 360x640 (37), sideways phone
  640x360 (37), tablet 810x1080 (22), computer 1280x720 (28), and the short game box 640x212 (18) and 312x176 (7).
  Flows: a fresh player, a kept save, the four questions, the notice, four saves kept, Spanish with Bigger text and
  the dyslexia letters, keys on the computer. The shared parts (`SaveCard`, `Dialog`, `Screen`) reach every size, so
  every size was shot. Pictures: `/mnt/project-files/step-5-slice-end/design-round-last-look/`.
- Chromium only in this container. The WebKit tablet ran in CI.
- CI at `4771372`: gate, browser-all, browser 1 to 10 of 10, test, lint, typecheck, build, budgets, rules, plan,
  preview, commit-authors and private-names all `success` (read from the check runs at 02:20 UTC).
- Play looked at twice: `*-02-play-0.5s` Time 6, Stars 0; `*-03-play-3.5s` Time 3; the count moves at every size.

## Round 1 findings, each rechecked

- **F1 (Important), save cards break words at Bigger text on the small phone: FIXED.** `phone-26`, `-27`, `-30`,
  `-33`, `-34`, `-35`: the picture sits above the words, no word is broken ("Guardado automático" wraps between its
  words), the bin stays beside the card and the next card shows. At normal text the card keeps the mockup's row
  (`phone-11`, `-18`, `-22`, `-36`, `-37`). Tablet and computer keep the row (`tablet-11`, `-21`, `computer-11`, `-22`).
- **F2 (Important), a question's second answer hidden in a short box: FIXED.** Sideways phone, default text:
  `phone-sideways-10`, `-13`, `-14`, `-16`; Bigger text, Spanish, with and without the letters:
  `phone-sideways-28`, `-32`, `-33`, `-34`, `-36`, `-37`. Short box 640x212: `box-640x212-10`, `-13`, `-14`, `-16`.
  In every one both answers sit side by side, in full view, the safe answer first and dark. Tall screens keep the
  answers stacked (`phone-10`, `-13`, `-14`, `-16`, `-28`, `-31`, `-32`, `tablet-10`, `-12`, `-13`, `-15`,
  `computer-10`, `-13`, `-14`, `-16`, `-28`).
- **F3 (Nit), heading lines touch with the dyslexia letters: FIXED.** `phone-25`, `-30`, `-32`,
  `phone-sideways-25`, `-31`.
- **F6 (Nit), a scrolled list had a hard cut at the top: FIXED.** The top now fades once the list has moved:
  `phone-12`, `-23`, `-27`, `phone-sideways-12`, `-15`, `-23`, `-27`, `-30`, `computer-12`, `-23`. Not scrolled, no
  top fade (`phone-11`, `computer-11`).
- F4 (sign's place in play), F5, E1, E2 and P1 to P5: not part of this fix, unchanged, as round 1 left them.

## New findings

No Important finding.

UNIT: `packages/shell` `theme/classes.ts` `fadesBoth` (used by `Screen.svelte`)
TAG: Nit
REQUIREMENT: drunk-grandma test (words easy to read); `visual-check` step 1, polish.
REASON: in a list window shorter than the two fades together, a scrolled list is washed out at both ends at once.
EVIDENCE: `box-640x212-08-save-your-game-saving-sign.png`, `-09`, `-15`: the one card in view is pale from the top
and from the bottom; only its name reads well. At `86f838c` the same window had the bottom fade alone.
EXPECTED: the words of the row in view stay full strength in a short window.
FIX: no top fade (or two shorter fades) when the list window is under about 6em tall; `theme/classes.ts` and
`Screen.svelte` only. When that file is next touched.

## Edge cases

- Short box 640x212 (the example's box on a sideways small phone): all four questions fit; the lists show under one
  card, as before the fix (round 1's queued row "Your saves under one card", not made worse).
- Tiny box 312x176 (smaller than any size the product is shown at; the example asks to turn the phone there): the
  list window is 36 px tall at `86f838c` and at `4771372` alike. The stacked card is taller now (99 px, was 60 px), so
  there is more to scroll, and a thumb on the part that shows still saves into Save 1 (probe at both commits:
  `box-312x176-probe-fix.png`, `main-box-312x176-probe.png`). The shooting script's tap on the card's middle timed out
  there at the fix head only; a script limit, not a person's. Pre-existing, not Important.
- Long words: Spanish at Bigger text with the letters, on the 360 px phone, is the widest case shot; no word broken.
- A save with no picture, an old save and one from a newer version: `phone-22`, `-23`, `-24`, `tablet-21`, `-22`,
  `computer-22`, `-24` read right in the row and stacked.
- Keys on the computer: focus ring on a card, a bin and the safe answer (`computer-26`, `-27`, `-28`).
- The notice with Bigger text in a short box (round 1's E2) was not shot again; the fix did not touch it.
- Not tested here: WebKit and Firefox by eye (CI only), a real phone or tablet (assumed to pass, not tested).

## Verdict

`4771372 PASS`. Both Important findings of round 1 are fixed and nothing new blocks. One new Nit (two fades in a
very short list). The changed pictures still wait for the owner on the screens page before merge.
