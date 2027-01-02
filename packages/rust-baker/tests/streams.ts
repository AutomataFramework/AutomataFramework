import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { readLightField } from '@automataframework/3d/scene'
import { keepBake, type LightInput } from '@automataframework/world-builder'
import { createRustBaker, rustBaker } from '../src/index.ts'
import { room, production } from './room.ts'

export async function streams() {
  const root = mkdtempSync(join(tmpdir(), 'light-streams-'))
  try {
    const scene = room()
    const input: LightInput = {
      ...scene,
      world: { ...scene.world, bake: { ...scene.world.bake, cornerOcclusion: true, tintedShadows: true } },
      paintedLight: [
        { id: 'glow', position3D: [-3, 0, -2], radius: 2, colour: [1, 0, 0], strength: 1, mode: 'add', sector: 'room' },
      ],
      materials: { ...scene.materials, coral: { ...scene.materials.coral, opacity: 0.3 } },
      assets: [Float32Array.of(-1, 0, 0, 1, 0, 0, 0, 2, 0)],
    }
    const options = { samples: 6, lamps: production.lamps! }
    const before = await keepBake(input, options, join(root, 'before'))
    const out = join(root, 'after')
    const after = await keepBake(input, options, out, rustBaker)
    const field = readLightField(after)
    assert.ok(field.paintedLight?.includes(160))
    assert.ok(field.cornerOcclusion?.some((value) => value < 255))
    assert.equal(field.sunKeys.length, 3)
    assert.deepEqual(after.subarray(32), before.subarray(32))
    const job = { scene: join(out, 'scene.json'), geometry: join(out, 'geometry.bin'), out, seed: 29, threads: 1 }
    const quality = createRustBaker({ bounces: 4, albedoBounce: true })
    const single = await quality.bake(job)
    const many = await quality.bake({ ...job, threads: 4 })
    assert.equal(single.digest, many.digest)
    assert.equal((await quality.bake({ ...job, threads: availableParallelism() })).digest, single.digest)
    assert.equal(many.bounces, 4)
    assert.notEqual((await quality.bake({ ...job, seed: 30 })).digest, single.digest)
    await assert.rejects(quality.bake({ ...job, threads: 0 }))
    await assert.rejects(quality.bake({ ...job, hash: 'invalid' }))
    const geometry = readFileSync(job.geometry)
    geometry[0] = 0
    writeFileSync(job.geometry, geometry)
    await assert.rejects(quality.bake(job))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
