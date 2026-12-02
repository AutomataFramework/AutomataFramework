// Writes the fixture models: `bun packages/3d/tests/fixtures/models/write.ts`. The gltf test checks the files on disk
// are still what this writes.
import { writeFileSync } from 'node:fs'
import { broken, crate } from '../../lib/glb.ts'

const here = new URL('./', import.meta.url)
writeFileSync(new URL('../blockout/public/models/crate.glb', here), crate())
for (const [name, bytes] of Object.entries(broken)) writeFileSync(new URL(name, here), bytes)
