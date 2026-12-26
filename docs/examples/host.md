# Start a game with an in-memory host

Use the same game definition for the browser and for tests. The browser host is the default. The memory host keeps saves and settings until you discard it.

```ts
import { memoryHost } from '@automataframework/core'
import { startGame } from '@automataframework/shell'
import { game } from './game.ts'

const host = memoryHost({ owned: ['brass-key'] })
host.screen.safeArea.right = 16
await startGame(game, { host })
```

The host reserves 16 pixels on the right for device controls. A zero inset lets the page set that edge with CSS, for example `--automata-safe-right: 24px`.

With the browser host, change `--automata-safe-right` on `:root` when the page layout changes. The game keeps following that value after a resize on devices with no right inset.

If the graphics device is lost, the shell pauses rendering and fits the replacement canvas to the latest safe area. A game paused by the player stays paused until they press Resume.

Read `start.owned` in the game's start function. A recorded play includes the items available at the start, so replaying it does not require the store. Send later changes that affect gameplay through recorded commands.

When implementing a host, run `await hostSuite(makeHost)` on an isolated test instance. Storage receives the existing `automata:<game-id>:` keys. Queue writes synchronously and reject `flush()` if they cannot be kept. The shell waits for that confirmation before reporting a successful save. If an autosave finishes first, the player still gets the result of the manual save.
