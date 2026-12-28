# Looks and filters

![Two figures in the courtyard](pictures/looks-and-filters.png)

In the courtyard press L to switch between Vintage and Modern, P to compare source and palette
textures, then A to change the sky. Reset before comparing the next setting.

Register a filter in the module and turn it on by name in the scene’s filter list. For a limited
palette, import `paletteSnapFilter` from `@automataframework/core/render` and set its palette to
the id of a loaded palette file. Toggle `on` while the camera stays still. Check text, character
silhouettes and shadow detail before using the filter across a whole game.

Copy `presets/palettes/automata56.json` or `resurrect64.json` from `@automataframework/core` into
your game and list the file as a `palette` in `automata.json`. This entry mixes nearby colours
in a fixed four-by-four pattern on both 2D and 3D stages.

```json
{ "id": "ink", "name": "paletteSnap", "on": true, "settings": { "palette": "automata56", "dither": 0.5 } }
```

Omit `dither` for solid colours. A 3D look can set `passes.medium.paletteTable` to `64` to
use a 1 MiB lookup table at Medium. Colours near a boundary can switch to the next swatch.
The default of `0` searches every swatch, as 2D always does.

[Reproduce](../guides.md#reproduce-a-picture) state [`looks-and-filters`](states.json) from [`looks`](../../packages/examples-3d/looks/src/main.ts)
with `automata shot --tick 0 --size computer --file looks-and-filters.png`.
