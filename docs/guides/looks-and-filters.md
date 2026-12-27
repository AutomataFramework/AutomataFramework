# Looks and filters

![Two figures in the courtyard](pictures/looks-and-filters.png)

In the courtyard press L to switch between Vintage and Modern, P to compare source and palette
textures, then A to change the sky. Reset before comparing the next setting.

Register a filter in the module and turn it on by name in the scene’s filter list. For a limited
palette, import `paletteSnapFilter` from `@automataframework/core/render` and set its palette to
the id of a loaded palette file. Toggle `on` while the camera stays still. Check text, character
silhouettes and shadow detail before using the filter across a whole game.

[Reproduce](../guides.md#reproduce-a-picture) state [`looks-and-filters`](states.json) from [`looks`](../../packages/examples-3d/looks/src/main.ts)
with `automata shot --tick 0 --size computer --file looks-and-filters.png`.
