import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createEngine, createSimulation, restoreState, serialize, step, takeEffects } from '@automataframework/core'
import { record } from '../../../../world-builder/tests/features/fracture/environment.ts'
import { breakPiece3D } from '../../../src/index.ts'
import { breaks } from '../../../src/loose/world.ts'
import { rooms } from '../occlusion/rooms.ts'
import { proof } from '../../lib/fracture.ts'

test('a scheduled break emits once and restoring an undrawn break emits nothing', async () => {
  const builder = createEngine()
  breakPiece3D(builder, 'panel')
  breakPiece3D(builder, 'panel')
  const { plan, content } = await builder.build()
  try {
    using simulation = createSimulation(plan, content, { players: 1, seed: 5 })
    step(simulation, [])
    expect(takeEffects(simulation, breaks)).toEqual(['panel'])
    breakPiece3D(simulation, 'second')
    const saved = structuredClone(serialize(simulation))
    expect(saved.shared?.['worlds:broken']).toEqual(['panel', 'second'])
    expect(restoreState(saved, simulation).ok).toBe(true)
    step(simulation, [])
    expect(takeEffects(simulation, breaks)).toEqual([])
  } finally {
    plan.destroy()
  }
})

test('a broken panel stays absent across tiers, replay, headless ticks and first restored frame', async () => {
  const bytes = Array.from(record())
  const data = rooms()
  const results = await Promise.all(
    (['low', 'medium', 'high', 'ultra'] as const).map((quality) => proof(data, bytes, quality)),
  )
  const fixture = new URL('../../lib/fracture.ts', import.meta.url)
  const script =
    "import {proof} from '" +
    fixture.href +
    "';import {readFileSync} from 'node:fs';const [world,bytes]=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(await proof(world,bytes,'low')))"
  const node = JSON.parse(
    execFileSync('node', ['--input-type=module', '-e', script], {
      input: JSON.stringify([data, bytes]),
      encoding: 'utf8',
    }),
  )
  for (const hashes of results) expect(hashes).toEqual(node)
}, 60000)
