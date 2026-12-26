# AutomataFramework

A small, agent-first framework for web games. Its [3D package](packages/3d/README.md) plays animation clips
on meshes and splats. Run `npx automata bake` in a game to generate splats from its models.
See how [Lantern Bay](examples/lit2d/src/main.ts) lights a [2D stage](packages/2d/README.md#light-a-stage) with the Vintage look.

Public packages are available on npm under the `preview` tag, including [@automataframework/core](https://www.npmjs.com/package/@automataframework/core).
Follow along at https://automataframework.com.

All packages use the [MIT licence](LICENSE). The pictures you make are yours.

For game assets, [save import settings and check target budgets](packages/tools/README.md#keep-asset-settings).
Run `automata check --target itch` to see which assets exceed that target's limits.

To clean a local PNG, put a matching `hero.art.json` beside `hero.png` with
`{ "maxColours": 16, "cell": 8 }` and run `make-art clean hero.png`. This replaces the PNG in place
without a service call. The first cleanup records the shrink in `hero.art.json`. Keep that file beside
the sprite so later colour or alpha repairs preserve its size. If you replace the PNG with another noisy
8× original, run the same command to shrink it again. Set `"cell": 1` to keep the current dimensions.

In a generation brief, set `palette` to `"resurrect64"`, a list such as `["#112233", "#ffeecc"]`,
or a local JSON path such as `"palettes/ink.json"`. The file holds a list or an object such as
`{ "colours": ["#112233", "#ffeecc"] }`. Paths start in the brief's directory and cannot use
`..` or symbolic links. Omit `palette` to let the cleaner choose colours.

In code, pass the palette explicitly to `toPalette(picture, palette)`. Import `resurrect64` from
`@automataframework/art` or use `readPalette` with a list, a `{ colours }` object or their JSON text.
It accepts six-digit hex colours with or without `#`. Use `loadPalette("palettes/ink.json", directory)`
to read a file. The directory defaults to the working directory.

For development, see [local verification](AGENTS.md#local-verification) and the [current queue](docs/queue.md).
