import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createSimulationHost } from '@automataframework/core'
import { addModel3D, drawModel3D } from '../../../src/index.ts'
import { readGlb3D, compose3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { glb, crate } from '../../lib/glb.ts'

test('an added model draws only in its own game', async () => {
  const data = crate()
  data.source.materials[0] = { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }
  const read = readGlb3D('crate.glb', glb(data))
  if (!read.ok) throw new Error(read.problems[0]!.message)
  const own = createSimulationHost()
  const other = createSimulationHost()
  const backend = referenceBackend3D()
  backend.resize(16, 16)
  const position3D = { x: 0, y: 0, z: 0 }
  try {
    const drawing = drawing3D(fixtureRenderer(own), backend)
    addModel3D(own, 'harbour/bench', read.value)
    function render(stage: ReturnType<typeof drawing3D>) {
      stage.begin()
      drawModel3D(fixtureRenderer(own), 'harbour/bench', { position3D, owner: 42 })
      stage.render(compose3D(position3D), () => {})
    }
    render(drawing)
    expect((await backend.readTargets()).owner).toContain(42)
    expect(() => render(drawing3D(fixtureRenderer(own), backend))).toThrow('harbour/bench')
  } finally {
    own.destroy()
    other.destroy()
    backend.release()
  }
})
