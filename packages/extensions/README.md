# @automataframework/extensions

This workspace package reserves one entry per game extension. The entries currently
provide names only. Gameplay code and checks still live in core.

Import a single descriptor from its subpath, for example
`import { life } from '@automataframework/extensions/life'`. The package has no root
entry. The `/catalog` entry lists all descriptors for tools that run in Node.
Headless entries work without the shell. The `/ui/*` paths are reserved for future
shell components.

## Writing UI

Keep the descriptor usable in Node. Give the UI the same name and pass it in
`startGame(game, { extensions: [atlas], ui: [atlasUi] })`. The game must also
list `"atlas"` in the manifest. See the [test extension](../shell/tests/fixtures/test-game/src/extension.ts).

UI components import only from `@automataframework/shell/kit`. Use `getHost()` inside a
component to read the game and send commands. Use `class={classes.title}` or a class
defined in the component’s own style block. The shell scans its own files for Tailwind
utilities. The kit exposes its geometry helpers in Node and its Svelte components in a page.
