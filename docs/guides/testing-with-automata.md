# Test a game with window.__automata

The shell installs `window.__automata` during `startGame`. You can use it in the game frame's console or in a browser test. The examples below run in an async test with a `page` that has opened the [2D starter](first-2d.md).

![The white player square and yellow coin before the first move](pictures/testing-with-automata.png)

## Wait for play

`ready` means the first frame has appeared. If `waiting` is true, click **Click to try**. Handle language and flashing-light questions between the two waits below. For a repeatable test, start with fresh browser storage and make the same choices each time.

```js
await page.waitForFunction(() => window.__automata?.ready === true)
await page.waitForFunction(() => window.__automata.started)
await page.evaluate(() => {
  const port = window.__automata
  if (port.screen() === 'menu') port.send('new-game')
})
await page.waitForFunction(() => window.__automata.screen() === 'play')
```

`send` dispatches a screen event. Check your [flow file](../../packages/create-automata/template/public/screens/flow.json) for the event and destination names. A screen ignores events it does not handle.

## Move exactly 30 ticks

Read `state()` as a snapshot. The top level includes `tick`, `seed`, `players`, `outcome` and `game`. The starter saves its player under `game.yard.player`. Use your own game's saved fields elsewhere.

```js
const start = await page.evaluate(() => {
  const port = window.__automata
  const idle = [{ down: [], sticks: {} }]
  const before = port.state()
  port.feed(idle)
  port.feedRuns([
    [30, [{ down: [], sticks: { move: [1, 0] } }]],
    [1, idle],
  ])
  return { tick: before.tick, x: before.game.yard.player.x }
})

try {
  await page.waitForFunction(tick => window.__automata.state().tick >= tick + 31, start.tick)
  const x = await page.evaluate(() => window.__automata.state().game.yard.player.x)
  if (x !== start.x + 90) throw Error(`Expected x = ${start.x + 90}, got ${x}`)
} finally {
  await page.evaluate(() => window.__automata.feed(null))
}
```

On a fresh run the starter moves three pixels per tick, so X goes from 20 to 110. The idle hold keeps real input out until the assertion finishes. A frame can advance several ticks, so wait for at least 31 ticks and assert the position. An exact tick comparison can miss the target.

Each run is `[positiveTickCount, inputsByPlayer]`. Give each local player a `down` array of held actions and a `sticks` object. For a tap, hold the action for one tick and follow it with an idle tick. A new `feedRuns` replaces the remaining queue. When it ends, the previous `feed` hold resumes, or the game reads live controls. Calling `feed` clears queued runs, including when you pass `null` to release control.

## Verify a deterministic replay

In the game folder, record the walk before changing the rules. Keep `plays/walk.json` with the test. Run only the replay command after editing the game.

```sh
npx automata record --name walk --seed 17 --players 1 --inputs '[[30,{"sticks":{"move":[1,0]}}],[1,{}]]'
npx automata replay
```

The command accepts a single player's object and fills in omitted `down` and `sticks`. The browser port expects the full player array. Replay runs every saved play and checks the ending tick and state hash. Confirm that the output counts a play. An empty `plays` folder also returns successfully.

For a mismatch, keep the original seed, player count, content and inputs. Compare shorter runs to isolate the first divergent tick. In the browser, compare `hash()` only at the same simulation tick. A live page may have advanced since the last poll. For the shell's replay viewer, `replay()` is null outside playback. Its `same` field is null until the end, then true on a match and false on a mismatch.

## Test a room and a disconnect

For solo play, use the local flow above. To test an offline reload, first load the resources your game caches while connected. Take the browser context offline, reload and check both startup and a gameplay action. Restore connectivity in a `finally` block.

For a network match, use two independent browser contexts and a test room server. The shell adds `online` when it has an `online` content file and the flow allows more than one player. Create a room, join by code and ready both players. Wait for play on each page before feeding that page's local input.

1. Read `window.__automata.online.hashes()` on both pages. Find a common confirmed `tick` after the action and compare its `hash`. Predictions can differ while inputs are in flight. Confirmed hashes arrive every 30 ticks and the port keeps the latest 30 entries.
2. For a replay, call `online.recordAt(600)` on each port **before** tick 600 is confirmed. Choose a future multiple of 30 for a longer test. Poll `online.recording()` on each page until both recordings have the requested `end.tick`, then compare the recordings.
3. Take one context offline. Wait for the disconnect notice and check the other player's progress. Reconnect, wait for recovery and compare a new common confirmed tick after reconnection. An old matching hash cannot prove recovery.

See the [two-player test](../../packages/shell/tests/journeys/online.spec.ts) for room setup and cleanup, and [saves and replays](saves-and-replays.md) for checkpoint checks. For a second test, [run a cutscene](content-and-2d-essentials.md#a-cutscene-with-movement-camera-and-dialogue) and verify that control returns to the player.

[Reproduce](../guides.md#reproduce-a-picture) state [`testing-with-automata`](states.json) from [`starter`](../../packages/create-automata/template/src/game.ts)
with `automata shot --tick 31 --size computer --file testing-with-automata.png`.
