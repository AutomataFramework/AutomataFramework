---
name: verify
description: Use when a change alters what the product does, before calling it done and before each commit that changes behavior: starts this repo's app or game from a clean checkout and drives it the way a person would.
---

# Verify

The framework's shell test game (`packages/shell/tests/fixtures/test-game/`), the game every pull request's play link
runs: a blue square to move, yellow stars to catch before the time runs out, with the shell's menus around it.

## Start it

From a clean checkout in a cloud container, in order. First pick the Node version (or other runtime) that `engines` in `package.json` asks for. Then install, build, and start every stand-in for an outside service (a database, payments, mail, sign-in), never the real one.

```bash
# Node 24 as `engines` asks (CI); Node 22 also builds it.
pnpm install --frozen-lockfile
node scripts/preview.ts build <scratchpad>/site      # the test game, as the preview job builds it; the starter in site/starter
python3 -m http.server 8123 --bind 127.0.0.1 --directory <scratchpad>/site   # serves it; no outside service is needed
```

It is ready when `preview.ts build` prints "Built the test game into ..." and http://127.0.0.1:8123/ answers. Last clean start, timed with `date` before and after: 21 seconds from a clean clone to served (15:59:47 to 16:00:08 UTC, 2026-12-08, install included), on commit 1cbed98.

## Drive it

Open it in a real browser: the Chromium and Playwright the container already has (`require('playwright')`, then `chromium.launch()`), at the sizes the change affects (see "Shoot what the change touches" in `visual-check`). Tap, click, type and press keys the way a person would, and find things by their label or role. Take a screenshot at deviceScaleFactor 1 for your own check, and save it in the scratchpad, never in the repo. The main screen, what it shows and how to use it:

Open http://127.0.0.1:8123/ at 1280 by 720. A new browser first asks "Pick your language" (English, Español, then
"Go on"), then warns about flashing lights ("OK, let's play"), then shows the splash ("Tap or press any key to skip").
The main screen is the menu: "Test Game" over the big "New game", "Settings ›" and "Bring in a save" buttons, the game
dimmed behind it. In a container a note at the bottom middle says the device has no graphics card; its × closes it.

## The journeys

One line each, from a person's side: where it starts, the steps, and what they see at the end.

- Play: menu, "New game": "Stars 0" and "Time" counting down at the top; hold an arrow key and the blue square moves
  that way. Look at play twice, 3 s apart: Time must change (6, then 3).
- Pause: in play, press Escape: "Paused" with "Resume", "Save ›", "Load ›", "Settings ›" and "Main menu".
- Settings: from the menu or the pause screen, "Settings ›": Language, Sound, Controls, Accessibility, Full screen and
  "‹ Back".
- Language: a fresh browser, pick Español, then the big button: the next screen reads "Luces que parpadean".
- Keep it?: after start-up, Settings, Language, pick the other one: "Keep English?" counts down from 10 with "Keep
  English" and "Volver a Español"; left alone 10 s, the screen is in Español again.
- These run as `pnpm test:browser` (Playwright, `packages/shell/tests/journeys/`).

## Stop it

Stop every server it started and clear what it wrote, so the next run starts clean.

Ctrl+C on the `http.server` (or stop its background task) and delete `<scratchpad>/site`. The game keeps its
settings and saves in the browser profile only, so a new browser context starts fresh.

## When it breaks

A step that breaks or flakes is fixed in this skill first. Each known way a start or a step fails, what it looks like, and the fix:

- "This device has no graphics card the game can use": expected in a container (no GPU); the game still runs. × closes it.
- `EADDRINUSE` on 8123: a server is still running; stop it or pick another port.
