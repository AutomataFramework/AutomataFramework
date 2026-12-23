import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createContext, provide, release } from '@automataframework/core'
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
  const own = createContext()
  const other = createContext()
  const backend = referenceBackend3D()
  backend.resize(16, 16)
  const position3D = { x: 0, y: 0, z: 0 }
  try {
    const drawing = provide(own, () => drawing3D(fixtureRenderer(), backend))
    provide(own, () => addModel3D('harbour/bench', read.value))
    function render(stage: ReturnType<typeof drawing3D>) {
      stage.begin()
      drawModel3D(fixtureRenderer(), 'harbour/bench', { position3D, owner: 42 })
      stage.render(compose3D(position3D), () => {})
    }
    provide(own, () => render(drawing))
    expect((await backend.readTargets()).owner).toContain(42)
    expect(() => provide(other, () => render(drawing3D(fixtureRenderer(), backend)))).toThrow('harbour/bench')
  } finally {
    release(own)
    release(other)
    backend.release()
  }
})
