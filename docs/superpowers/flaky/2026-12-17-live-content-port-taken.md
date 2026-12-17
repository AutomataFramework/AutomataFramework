# `live-content.spec.ts`: "Port … is already in use" when the live game starts

Cause: the live game helper (`tests/lib/live-game.ts`) asked Vite for `port: 0`. Vite 8 does not bind port 0: it asks
the system for a free port, lets it go, then binds that number (`httpServerStart`, `getAvailableEphemeralPort` then
`tryBindServer`). In that moment another worker's server can take the number, and Vite throws instead of trying again.

- Seen: pull request #249 run 49939206494, piece 4 of 10 (job 153922603214), `[computer]`, head 00f3a43,
  2026-12-17 00:19 UTC: "on a computer with no touch controls, the card is at most 31em wide and centred in the game"
  failed with `Error: Port 37257 is already in use` at `live-game.ts:44` (`await server.listen()`).
- Not reproduced locally (a race between workers); the cause is in Vite's code named above.
- Fix: the helper binds its own Node server on port 0 (one bind, no gap) and runs Vite in middleware mode on it,
  page and live updates (`hmr.server`) alike. What the journeys check is unchanged.
- After the fix: `live-content.spec.ts` small-phone and computer, 15 passed, live updates and reloads included.
- Never retried to green.

Closed: 2026-12-17, by the fix in `tests/lib/live-game.ts` (pull request #249).
