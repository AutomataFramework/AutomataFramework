# AutomataFramework

A small, agent-first framework for web games. Work focuses on the core game systems. 3D is planned after
the core work and an audit. Existing 2D packages remain available, with further 2D work on hold.

Public packages are available on npm under the `preview` tag, including [@automataframework/core](https://www.npmjs.com/package/@automataframework/core).
Follow along at https://automataframework.com.

The code is MIT (see `LICENSE`), except `packages/art`, which is GPL-3.0-or-later because the unfake.js core it
carries includes libimagequant. Games never load `packages/art`, and the pictures it makes are yours.

For development, see the [verification checklist](AGENTS.md#verification-checklist) and [current queue](docs/superpowers/queue.md).
