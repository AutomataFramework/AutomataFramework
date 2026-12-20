# AutomataFramework

A small, agent-first framework for web games. Its [3D package](packages/3d/README.md) plays animation clips
on meshes and splats. Run `npx automata bake` in a game to generate splats from its models.
Existing 2D packages remain available, with further 2D work on hold.

Public packages are available on npm under the `preview` tag, including [@automataframework/core](https://www.npmjs.com/package/@automataframework/core).
Follow along at https://automataframework.com.

The code is MIT (see `LICENSE`), except `packages/art`, which is GPL-3.0-or-later because the unfake.js core it
carries includes libimagequant. Games never load `packages/art`, and the pictures it makes are yours.

For development, see [local verification](AGENTS.md#local-verification) and the [current queue](docs/queue.md).
