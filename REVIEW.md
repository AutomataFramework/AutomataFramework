# Review

The reviewer reads this file from `main`, never from the pull request being judged. It holds only what a diff can show. Each rule points at the test that enforces it, or at `this-repo` where none does.

## Order

1. The acceptance criteria come first: a gap against one is Important.
2. `## Reaches`: every changed exported symbol's callers are listed, and the tests listed ran. A caller left out is Important.
3. The feature map (`docs/superpowers/features.md`): every journey the change touches still has its test.
4. The standing rules below.
5. What the criteria missed: exploratory checks, then nits.

## Measure, do not eyeball

Contrast, overlap between controls, sizes, positions and how much shows through a panel are measured from the pixels at the 3 sizes of the device matrix. Judge by eye only what cannot be measured.

## Edge cases and CI

- Each audit's `## Edge cases` section has one line per case in `build`'s quality bar (leaving mid-request, slow or failed network, the smallest phone, WebKit): what ran, its evidence, PASS or FAIL. A case with no line, or checked only by reading the code, is Important. Where WebKit cannot run (a cloud container has none), the line names the CI job that ran it.
- Before a PASS, the reviewer waits for every CI job at the commit it judges to end, reads the log of each one not green, and lists every job and its result in the audit. A PASS that skips a job counts for nothing.

## Standing rules

- Every journey creates, reads, updates and deletes what a person can make in it, and the journey tests cover all four.
- The drunk-grandma test: plain words, one main action per screen, big obvious buttons, no jargon.
- No two controls overlap, on any screen, at any size in the device matrix.
- A changed picture, shot beside its approved mockup board by board, differs only where the owner OK'd (`visual-check`).
- Everything works with the keyboard alone, and focus is always visible; a focus outline shows only for keyboard focus.
- Every game default holds: touch first, then gamepad, then keyboard and mouse, with the Mac trackpad first class; English and Spanish; 30 fps minimum, 60 target; accessibility first; content is plain editable files, no lock-in. No private game name in this public repo. Line budgets hold. `art` stays GPL-3.0-or-later; every other package is MIT.

## Tags

- **Important:** breaks a criterion, a standing rule or a test. Blocks the merge.
- **Nit:** noted in the pull request, fixed when that file is next touched. Never blocks.
- **Pre-existing:** a bug that was there before this change. Queued and built without asking. Never blocks.

## Lessons

One line each, with its trigger (the paths or the kind of change a diff shows), what to look for and the failure behind it. The retrospective prunes them.

- A changed template (`packages/create-automata/template/`): `## Reaches` lists every reader of the template, such as
  `scripts/check-line-budgets.ts` and `packages/tools/tests/lib/tools.ts` (`templateGame`); #122 left both out (owner,
  2026-12-02).
- A new or changed check in a test: the body names the change that turned it red; with none, Important. #162's
  stat read an idle frame, #73's case checked only non-null, and the criterion-7 measure passed split words (step 5).
- A journey that presses a key or pad button on a screen: it lets go before the next wait, or says why it holds; a hold
  across frames races the 800 ms repeat on slow WebKit (seen on #152 and #170).
- A shell screen or question (`packages/shell/src/`): measured in a real example's 212 px box (640 by 360), at Normal
  and Bigger text 2, dyslexia letters, English and Spanish, each question asked both ways; every part whole inside each
  box that clips it (a card's fade too, not only the page); a word cut or broken mid-word is Important (E2, #186, 7-w).
