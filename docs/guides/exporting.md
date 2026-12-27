# Exporting

![The Beacon Bay preview in a fresh browser](pictures/exporting.png)

Run `npx automata check`, then `npx automata export web` in the game folder. Serve the contents
of `dist/web` locally over HTTP. Open it in a fresh browser profile and check the first screen,
one full round and a reload from a save.

Watch the network panel for missing files, especially when the game lives below a subdirectory.
Keep font and asset notices in the package. For a downloadable archive use
`npx automata export itch` and inspect `dist/itch/game.zip` before uploading it.

[Reproduce](../guides.md#reproduce-a-picture) state [`exporting`](states.json) from [`beacon-bay`](../../packages/shell/tests/lib/beacon-bay.ts)
with `automata shot --tick 0 --size computer --file exporting.png`.
