# AutomataFramework

A small, agent-first framework for web games. Its [3D package](packages/3d/README.md) plays animation clips
on meshes and splats. Run `npx automata bake` in a game to generate splats from its models.
Existing 2D packages remain available, with further 2D work on hold.

Public packages are available on npm under the `preview` tag, including [@automataframework/core](https://www.npmjs.com/package/@automataframework/core).
Follow along at https://automataframework.com.

All packages use the [MIT licence](LICENSE). The pictures you make are yours.

To clean a local PNG, put a matching `hero.art.json` beside `hero.png` with
`{ "maxColours": 16, "cell": 8 }` and run `make-art clean hero.png`. This replaces the PNG in place
without a service call. Use `"cell": 1` for a finished picture that needs only colour and alpha cleanup.
A generation brief can also specify `palette` as an array of `#rrggbb` colours or `"DUEL"`.

For development, see [local verification](AGENTS.md#local-verification) and the [current queue](docs/queue.md).
