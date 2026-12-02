# `page.spec.ts` buzz journey lands on Settings instead of play

Cause: a race condition, suspected and not proven. Under four workers the tap on "New game" right after `send('skip')`
landed on Settings, so the stars were never caught. Four runs alone passed. The journey checks buzz, not the menu, so it
now starts play with the `new-game` event; the menu's taps stay covered by `shell.spec.ts`.

- Seen: local run on branch `claude/project-thread-l3pvyt` (#68), before commit, `[small-phone]`, 2026-12-02, with
  `--workers=4`: "page.waitForFunction: Timeout 15000ms exceeded", the page on Settings.
- Green: the same test alone, `--repeat-each=4 --workers=2`, 4 passed. Never retried to green in CI.
- Fix: `send(page, 'new-game')` and `screenIs(page, 'play')` in both buzz journeys.
- Closed: by #68. If a menu tap is seen landing on the wrong button again, look at the menu's entrance animation first.
