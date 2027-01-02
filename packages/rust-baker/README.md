# Optional native light baker

Build once from the repository root with Node 24 and the pinned Rust toolchain.

```sh
pnpm install --frozen-lockfile
pnpm --filter @automataframework/rust-baker... build
cargo build --manifest-path packages/rust-baker/native/Cargo.toml --release --locked
```

For a compiled sector plan, keep the intermediate job and write the encoded result separately.
The renderer reads the returned bytes with `readLightField`.

```ts
import { writeFile } from 'node:fs/promises'
import { buildSurfaces, buildWorld, keepBake, type CompiledSectors, type LightInput } from '@automataframework/world-builder'
import { createRustBaker } from '@automataframework/rust-baker'

async function bakeRoom(plan: CompiledSectors, materials: NonNullable<LightInput['materials']>) {
  const input = { shell: buildSurfaces(plan).shell, world: buildWorld(plan), materials }
  const baker = createRustBaker({ threads: 4, bounces: 4, albedoBounce: true })
  const bytes = await keepBake(input, { spacing: 0.75, samples: 256 }, 'bake', baker)
  await writeFile('light.bin', bytes)
}
```

Omit the last argument for TypeScript. Use `rustBaker` for two neutral bounces. Supply
`binary` to select an existing executable. Worker count changes scheduling only.
With `albedoBounce: true`, the tracer uses linear RGB when available, then the hex
swatch, then 0.6 grey. It also samples a sun disc and filters linear light with three
à trous passes before RGBM encoding. Each pass follows the surface normal and stays
inside the occupied chart. The renderer still supplies unobstructed direct sun.
Enable tinted shadows to bake transmitted sunlight through glass. Door leaves and
shutters move at runtime. Fixed frames and glass remain in the bake.
Set spacing before creating the job. The executable traces each supplied probe
and every covered texel, even when the job requests four samples or fewer.

To replay a retained job directly, run the following from the package directory.

```sh
native/target/release/automata-light-baker --scene bake/scene.json --geometry bake/geometry.bin \
  --out replay --seed 7 --threads 4 --bounces 4 --albedo-bounce
```

The standalone command hashes both input files, seed and tracing options unless
given the builder's 64-digit `--hash`. Its intermediate `light.bin` starts with
normalized float RGBM planes. Only the builder encodes these planes into the
region PNGs needed by the runtime. See the [comparison](../../docs/superpowers/audits/m4b-2-rust-baker.md).
