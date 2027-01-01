import { expect, test } from 'bun:test'
import { buildColliders, compileSectors, type SectorsPlan } from '@automataframework/world-builder'
import example from '../docs/examples/sectors3D.json' with { type: 'json' }

test('decorative plants leave collision bodies unchanged', () => {
  const data = structuredClone(example) as SectorsPlan
  function bodies() {
    const result = compileSectors(data)
    if (!result.ok) throw Error(JSON.stringify(result.problems))
    return buildColliders(result.value).bodies
  }
  const original = bodies()
  data.sectors[0]!.components = { foliage3D: { model: 'grass', density: 32, seed: 1, sway: 1 } }
  expect(bodies()).toEqual(original)
})
