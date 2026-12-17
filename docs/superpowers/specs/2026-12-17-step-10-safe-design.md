# Step 10-safe · Safe start

Roadmap row `10-safe`, lane 2 (`packages/shell/`), one builder, one pull request. Written on `main` d4ebb336.
Step 10's spec is not reopened. Built before the core batch goes live (row CG).

## Outcome

When the last start of a game stopped before its first screen showed, the next start opens one full-screen
page, in the look of the "may run slowly" page (#250), in the player's language. It says the game did not start
last time and that the saves are safe, and it has two buttons. **Start with default settings** puts the stored
settings back to a first visit's and starts. **Try again as is** changes nothing and starts. No save is read,
written or removed by either. A start that finishes, or that the player simply left, asks nothing.

## Product decisions (confirmed by the owner)

- The page is the shell's full-screen question page, as #250 drew it, in all six shell languages.
- Its words say plainly that the last start did not finish before the menu opened.
- The big main button is "Start with default settings": stored settings only, every save untouched.
- The second button is "Try again as is": settings kept, the mark of the failed start put down, the game starts.
- The main button has the focus as the page opens, for keys, a pad and a finger or mouse, as `10a-ef` did for
  "Try again".
- Whole and readable at Normal, at Bigger text 2, and at Bigger text 2 with the dyslexia letters, at 360 by 640,
  640 by 360, the example's framed 212 px box, the tablet and 1280 by 720.
- A mockup at real device sizes is approved before any UI is built. A journey breaks a start, reloads, sees the
  page, picks the main button, and finds the saves as they were and the menu whole.

## The design

**A failed start is followed by a recovery start.** A recovery start is an ordinary start with two differences:
its settings are read from a store that holds back the stored ones, and its first start-up step
(`startup.ts`, Chain of Responsibility) asks the page. Both answers set what is stored and reload the page once, so
the start after it is an ordinary one. Nothing after the page runs in a recovery start.

This reuses the whole of #250: `Dialog.svelte` with `full: true`, the modal stack, the focus on the main button,
Escape, the pad, the browser's Back, reading aloud and the controls strip. No part of `Dialog.svelte`,
`Shell.svelte`, `modals.ts`, `navigate.ts`, `guard.ts` or `settings.ts` changes. A page drawn before the settings
are read was weighed and dropped: it would need a second small shell (root classes, text sizes, words in six
languages, letters, keys, pad and Back), kept equal to the first by hand.

**What a recovery start reads.** The settings a player needs to read and answer the page are kept, each checked
as any stored setting is: `language`, `textSize`, `contrast`, `palette`, `motion`, `readableFont`, `narrate`.
Every other setting is a first visit's. If a recovery start itself fails, the next one reads none: first-visit
settings whole. Nothing a recovery start sets is written to storage: writes to the settings key stay in memory
for that visit.

**All of it is one new file**, `packages/shell/src/features/startup/safe-start.ts`, in the existing `startup`
feature (part `host`). The page's own events, the frame and the reload come in as one small port, so every
case below replays in a unit test.

```ts
/** What safe start asks of the page. The browser's own by default; a test hands in its own. */
export type StartPage = {
  hidden(): boolean
  on(type: 'pagehide' | 'visibilitychange', run: () => void): void
  frame(run: () => void): void
  reload(): void
}

export function createSafeStart(page?: StartPage): {
  /** Reads and sets the mark, watches the page being left, and gives the store the settings are read from. */
  open(store: KeyValue, gameId: string): KeyValue
  /** The loading is over and the page guards itself: wraps the guard's `show` so an early error is marked. */
  guarded(show: (error: unknown) => void): (error: unknown) => void
  /** The start ended in an error. Does nothing before `open` or after the first screen has drawn. */
  failed(): void
  /** The first screen is up: one frame later, with no error since, nothing more can mark this start. */
  shown(): void
  /** The start-up step that asks the page on a recovery start, then sets what is stored and reloads. */
  step(ask: (dialog: Dialog) => Promise<string>): Step
}
```

`start.ts` gains five lines and no logic: the import; `safe` in `begin`'s `setup` type
(`safe: createSafeStart()` joins the `setup` literal on its line); `setup.safe.failed()` before `say` in
`startGame`'s catch; `setup.safe.step((dialog) => parts.ask(dialog))` first in `runSteps`; `setup.safe.shown()`
after `navigator.show()`. Two calls change in place: `createSettings(setup.safe.open(store, manifest.id), …)` and
`guardPage(window, setup.safe.guarded(() => navigator.fail()))`. Saves keep the real `store`.

## State machine and storage lifecycle

One mark, in the game's own key-value store beside its settings and saves: `automata:<game id>:start`. It is
not a setting, so damaged settings cannot hide it and putting the settings back cannot remove it. It has three
values: none, `starting`, `recovering`. `open` runs after the game's files are read and checked, so a mistake
in a game's files (written on the page for its maker, as today) never sets it.

What a start does, from the mark it **found**:

| Found | This start | Settings it reads | Mark while it works |
|---|---|---|---|
| none | ordinary | the stored ones | `starting` |
| `starting` | recovery | the reading settings only | `recovering` |
| `recovering` | recovery | none: a first visit's | `recovering` |

What moves the mark during a start:

| What happens | The mark after |
|---|---|
| `open` | the value in "Mark while it works" |
| The page is hidden or left while the start works, no error seen | put back as found |
| The page is visible again while the start still works | the working value again |
| `guarded`: the loading screen is down and `guardPage` listens | put back as found; leaving is no longer watched |
| `failed` before `guarded` (the start's promise rejects) | stays the working value; leaving is no longer watched |
| `failed` after `guarded`, before the first screen has drawn (the guard caught an error) | the working value, written again |
| `shown`, one frame on, no error since | unchanged (none on an ordinary start); `failed` now does nothing |
| The tab is killed, or the page stops answering, while the start works | stays the working value: nothing runs |
| The page's main button | the settings key is removed, the mark is removed, the page reloads |
| The page's second button, Escape, pad B, the browser's Back | the mark is removed, the page reloads |

So a mark is left only by a start that rejected, by an error the guard caught before the first screen drew, or
by a page that died while it worked. Waiting on the player ("Click to try", turn sideways, the language, the
flashing-lights warning, "may run slowly") holds no working mark, and leaving during the loading bar puts the
mark back. A recovery start left at its page finds the same mark next time: the question stays owed.

Storage, exactly:

- Read: `automata:<id>:start`; on a recovery start `automata:<id>:settings`, once, for the reading settings.
- Written: `automata:<id>:start` only. A recovery start writes no setting; its settings atom writes to memory.
- Removed by the main button: `automata:<id>:settings` and `automata:<id>:start`. By the second: the mark only.
- Never touched, read or listed: `automata:<id>:save:*`.
- A store that refuses a read or a write of the mark is treated as no mark: the start is ordinary and never
  fails because of the mark. Stored settings that are not JSON give a recovery start no reading settings.

## The page

One `Dialog`, asked at the default level, first in the chain (before turn sideways, so it shows over it):

```ts
{
  title: 'safeStart',
  body: 'safeStartBody',
  buttons: [
    { id: 'defaults', label: 'safeStartDefaults', main: true },
    { id: 'again', label: 'safeStartAgain' },
  ],
  safe: 'again',
  full: true,
}
```

Exact words, four new message names in each of `packages/shell/messages/{en,es,pt,ja,zh,ko}.json`
(then `pnpm --filter @automataframework/shell compile:words`):

| | `safeStart` | `safeStartBody` |
|---|---|---|
| en | The game didn't start last time | It stopped before the menu opened. Your saves are safe. |
| es | El juego no arrancó la última vez | Se detuvo antes de abrir el menú. Tus partidas están a salvo. |
| pt | O jogo não abriu da última vez | Ele parou antes de abrir o menu. Seus jogos salvos estão seguros. |
| ja | 前回はゲームを起動できませんでした | メニューが開く前に止まりました。セーブデータは無事です。 |
| zh | 上次游戏没能启动 | 游戏在打开主菜单之前就停住了。你的存档是安全的。 |
| ko | 지난번에 게임이 시작되지 않았어요 | 메뉴가 열리기 전에 멈췄어요. 저장한 게임은 안전해요. |

| | `safeStartDefaults` | `safeStartAgain` |
|---|---|---|
| en | Start with default settings | Try again as is |
| es | Empezar con los ajustes iniciales | Volver a intentar tal cual |
| pt | Começar com as configurações padrão | Tentar de novo como está |
| ja | 初期設定で始める | 今の設定のままもう一度試す |
| zh | 用默认设置启动 | 保持现在的设置再试一次 |
| ko | 기본 설정으로 시작하기 | 지금 설정으로 다시 시도하기 |

The words follow each file's own: Ajustes, partidas, a salvo; Configurações, jogos salvos; 設定, セーブデータ, 無事;
设置, 存档, 安全; 설정, 저장한 게임, 안전해요. The second line ends as `oopsBody` does, so "your saves are safe" reads the same
on both pages. The page shows in the stored language when it can be read, else the device's, as a first visit.

## Focus and input

All of it is the dialog's own behaviour today; the criteria hold it for this page.

- **Focus.** One frame after the page opens the main button has the focus, whatever device was last used. No
  Tab or arrow comes first. A finger or mouse sees no ring; keys and a pad do.
- **Keys.** Enter or Space presses the focused button. Arrows and Tab move between the two and wrap, never
  leaving the page. Escape answers `again`.
- **Pad.** A presses the focused button. The d-pad and stick move between the two. B answers `again`.
- **Touch and mouse.** A tap or click on either button answers it. Both are at least 44 px tall.
- **The browser's Back** answers `again`, as for any dialog.
- **Order.** The main button is first: above the second, or before it in the short boxes' row.
- **Read aloud.** `role=dialog`, `aria-modal`, the title as its name. With Read menus out loud kept, it is read
  as any dialog is.
- After either answer the page reloads; the start after it gives the focus as a start always does.

## The mockup comes first

Before any UI line is written, a mockup of the page is shown to the owner at real device sizes and approved:
the real full page on the test game with this spec's words, as #250's boards were made. Boards: 360 by 640,
640 by 360, the example's framed 212 px box, the tablet (1080 by 810) and 1280 by 720; each at Normal, Bigger
text 2, and Bigger text 2 with the dyslexia letters; each in English, Portuguese (the longest buttons) and
Japanese. 45 boards. If a button is not whole on a board, the words are shortened and shown again; the type,
the 44 px and the page's rules do not move. The storage and state work (criteria 1 to 6) may be built first.

## Line budgets

Counted on `main` d4ebb336 with `bun scripts/check-line-budgets.ts`. No budget is raised and no part is new.

| File | Change | Part: now, after, budget |
|---|---|---|
| `packages/shell/src/features/startup/safe-start.ts` | new, about 80 | `host`: 328, about 408, 450 |
| `packages/shell/src/features/start/start.ts` | +5, two calls changed in place | `start`: 693, 698, 700 |
| `packages/shell/messages/*.json`, `packages/shell/compiled/` | four names, six files | not counted |
| `packages/shell/tests/features/startup/safe-start.test.ts` | new | tests |
| `packages/shell/tests/journeys/safe-start.spec.ts` | new | tests |
| `packages/shell/tests/lib/notice-page.ts` | the five boxes and three looks shared, if needed | tests |
| `playwright.config.ts` | `safe-start` joins the tablet's and the computer's lists | not counted |
| `docs/superpowers/features.md`, `roadmap-details.md`, `docs/queue.md` | rows for the criteria; `10-safe` status | notes |

Count before the first line. If `start` would pass 700, the lines go to `safe-start.ts` (a wider `open`),
never to a part they do not belong to; a part that would pass its budget is split.

## Acceptance criteria

Unit tests (`safe-start.test.ts`, a memory store and a hand-driven `StartPage`):

1. **An ordinary start leaves nothing.** No mark found: `open` returns the same store, the mark is `starting`,
   `step.needed()` is false; after `guarded` the mark is none; after `shown` and a frame, `failed` writes nothing.
2. **A failed start is marked.** `failed` before `guarded`: the mark stays `starting`, and a `pagehide` after it
   does not remove it. `failed` after `guarded` and before `shown`'s frame: the mark is `starting` again.
3. **Leaving is not failing.** `pagehide`, or `visibilitychange` to hidden, while working with no error: the mark
   is as found. Visible again before `guarded`: the working value again. After `guarded` neither event writes.
4. **A recovery start holds the settings back.** Found `starting`, stored settings with `textSize: 2`,
   `readableFont: true`, `language: 'es'`, `music: 5` and changed `bindings`: `createSettings` over the returned
   store has the first three as stored and the last two as a first visit's; a `set` on it leaves the stored text
   byte for byte; the mark is `recovering`; after `guarded` it is `starting`. Found `recovering`: every setting
   is a first visit's and after `guarded` the mark is `recovering`. Stored settings that are not JSON: a first
   visit's, no throw.
5. **The answers.** `step.run()` asks the dialog above, field for field. `defaults`: the settings key is gone,
   the mark is gone, `reload` ran once, and a later `pagehide` writes nothing. `again`: the stored settings are
   byte for byte as before, the mark is gone, `reload` ran once. In both, every `automata:<id>:save:*` key and
   its value are as before, and `run()`'s promise does not settle.
6. **A store that refuses.** A store whose `get`, `set` or `remove` throws for the mark: `open` does not throw
   and the start is ordinary.

Journeys (`safe-start.spec.ts`, the test game):

7. **The whole journey.** Play, save into Save 1, set Music to a value that is not its first; note every
   `automata:test-game:save:*` entry. Break the next start only: an init script that, when a session mark is
   set, clears it and makes the canvas give no drawing context, so the stage cannot open (the builder may pick
   another probe that fails after the game's id is read and before the first screen). Reload: the page for a
   game that cannot start shows and the mark is `starting`. Reload: the full page is up before any screen,
   with `safeStart`'s words as its name, `safeStartBody`'s line and the two buttons in order;
   `window.__automata.started` is false. Press the main button: after the reload the start asks what a first
   visit asks, the menu shows whole with no dialog, Music is its first value, the mark is gone, and every noted
   save entry is equal byte for byte; Save 1 loads and plays. A reload after that shows no page.
8. **Try again as is.** With the mark `starting` put in storage before the load and Music changed: the page
   shows; the second button reloads to the menu with Music as changed and the mark gone. Escape, pad B and the
   browser's Back each do the same.
9. **Inputs.** As the page opens the main button is focused with nothing pressed first. On the computer Enter
   alone picks it, and with a stand-in pad A alone picks it; on the small phone a tap on it picks it and a tap
   on the second button picks that. Arrow down then Enter picks the second button.
10. **Whole everywhere.** In the five boxes, at the three looks, in all six languages (the settings kept before
    the load, the mark put in storage): the page fills the game's box with nothing of the game round it; both
    buttons are whole, in view without scrolling, at least 44 px tall and not over each other, the main one
    first; the title and the line are whole, or scroll in their own area with the fade showing; no word is cut
    or broken over two lines (Japanese and Chinese excepted). The page is in the kept language, text size and
    letters.
11. **Never by leaving.** A start held at the loading bar (one file read after the game's id answers late) and
    reloaded shows no page. A start reloaded at the flashing-lights warning shows no page.
12. **An early error the guard catches.** An error thrown on the page after the loading screen is down and
    before the first screen draws (a start-up question is up): the mark is `starting`; after a reload the page
    shows. The same error thrown in play, after the menu showed, leaves no mark.
13. **Pictures.** The build shoots the mockup's 45 boards and each is read beside its board; a difference blocks
    the merge.
14. **Nothing else moved.** `notice-page`, `notice-page-sizes-1`, `notice-page-sizes-2`, `notice-page-boards`,
    `shell`, `page`, `settings` and `saves` pass unchanged. Budgets pass with none raised. Names are full words.

## Edge cases

- **The start fails on first-visit settings too.** The cause is not a setting. No page can show; the game says
  what it says today, each time. Nothing is lost and nothing loops in storage.
- **The page is left unanswered.** Closed or reloaded with the page up: it shows again next time.
- **"Click to try".** A game that waits for a press shows the page after the press, and waits for a press again
  after the reload.
- **Private browsing, a full disk.** The store is memory for the visit, so no mark outlives it: no page, as today.
- **Slow network.** The page needs no file a start has not already read. A language's words arriving late are
  written again when they arrive, as any dialog's.
- **A start that waits for ever** (a file that never answers) looks like a slow one and is not marked. Said once.
- **Two copies at once.** A second window of the same game opened while the first still shows its loading bar,
  both visible, sees the mark and shows the page; "Try again as is" passes it. Said once, not fixed.
- **WebKit.** Criteria 7 to 10 run on the tablet's WebKit profile too.

## Boundaries

- Not here: a switch in the page file, a setting, a Settings row, a "safe mode" that keeps running on changed
  settings, any change to the error screen or to damaged saves' words, any new example (a game's maker writes
  nothing for this; the feature map's rows are its record).
- Settings only. No save, replay, picture or save file is read or changed by this code.
- If a criterion cannot be met without changing `Dialog.svelte`, `Shell.svelte` or a budget, stop and report.

## Verification commands

From the repository root, Node 24, pnpm 10 and Bun:

```sh
pnpm install --frozen-lockfile
bun scripts/check-line-budgets.ts
pnpm --filter @automataframework/shell compile:words
bun test --isolate packages/shell/tests/features/startup packages/shell/tests/features/words
pnpm lint
pnpm knip
pnpm typecheck
pnpm test
pnpm build
bun scripts/check-line-budgets.ts
pnpm test:browser safe-start
pnpm test:browser notice-page shell.spec page.spec settings.spec saves.spec
node scripts/preview.ts build "$(mktemp -d)"
git diff --check
```

Then serve the preview build, break a start by hand on a phone-sized window and on 1280 by 720, and walk
criterion 7 with keys, a pad and touch.

Patterns: Chain of Responsibility (the start-up step), State (the mark's three values), Decorator (the store
that holds the settings back). The page, its look and its inputs are reused whole.

## Calls made in writing (the owner may overrule any)

- **Both answers reload once.** The page is drawn by the running shell on held-back settings, so the chosen
  settings take effect on a clean start. "Try again as is" therefore starts again rather than going on in place.
- **A false alarm must be near impossible**, because the focused button puts settings back. So leaving, a slow
  load and waiting on the player never mark a start, at the price of the two "said once" cases above.
- **The reading settings are kept for the page only.** After the main button they are a first visit's too, and
  the start asks the language and shows the warnings again, as a first visit does. That is what "default
  settings" says.
- **Escape, B and Back mean "Try again as is"**: the answer that changes nothing.
- **The mark is its own key**, not a setting, and is keyed by the game's id, so games on one site do not share it.
