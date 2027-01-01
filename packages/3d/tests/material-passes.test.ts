import { expect, test } from 'bun:test'
import type { Renderer } from '@automataframework/core'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { material } from '../src/materials/material.ts'
import { passes } from '../src/appearance/passes.ts'
import { lookPresets } from '../src/look/appearance-settings.ts'
import { materialChain, expandPasses, passOf } from '../src/material-draw/passes/chain.ts'
import { bindPass } from '../src/material-draw/passes/draw.ts'
import { materialLibrary } from '../src/material-draw/library.ts'
import { warmLooks } from '../src/stage/pipelines/warm.ts'
import { mesh } from '../src/shaders/forward/programs.ts'
import { frame } from './features/render-graph/frame.ts'
import clay from '../../../docs/examples/blue-clay.json' with { type: 'json' }

test('material defaults, growth range, depth tests and face selection', () => {
  expect(material.schema.parse(clay)).toMatchObject({ grow: 0, faces: 'front' })
  expect(material.schema.parse({ ...clay, nextPass: 'hull', grow: 0.25, faces: 'back', depth: {} })).toMatchObject({
    nextPass: 'hull',
    grow: 0.25,
    faces: 'back',
    depth: { test: 'nearer', write: true },
  })
  for (const invalid of [
    { grow: -0.1 },
    { grow: 0.251 },
    { faces: 'inside' },
    { depth: { test: 'never' } },
    { depth: { write: 1 } },
    { nextPass: '' },
  ])
    expect(material.schema.safeParse({ ...clay, ...invalid }).success).toBe(false)
  for (const preset of Object.values(lookPresets))
    for (const tier of Object.values(preset.passes)) expect(tier.materialPasses).toBe(0)
  for (const [tier, limit] of Object.entries({ low: 1, medium: 2, high: 3, ultra: 3 })) {
    expect(passes.safeParse({ [tier]: { materialPasses: limit } }).success).toBe(true)
    expect(passes.safeParse({ [tier]: { materialPasses: limit + 1 } }).success).toBe(false)
  }
})
const entry = (id: string, changes: object = {}) => ({ material: material.schema.parse({ ...clay, id, ...changes }) })
const base = entry('base', { nextPass: 'rim' })
const rim = entry('rim', { grow: 0.03, faces: 'back', nextPass: 'wash' })
const wash = entry('wash', { faces: 'both', depth: { test: 'farther', write: false } })
const library = new Map([base, rim, wash].map((item) => [item.material.id, item]))

test('link order is stable and a cycle cannot draw the same material twice', () => {
  expect(materialChain(library, base, 3)).toEqual({ chain: [base, rim, wash], dropped: false })
  const loop = new Map(library)
  loop.set('wash', entry('wash', { nextPass: 'base' }))
  expect(materialChain(loop, base, 3).chain).toHaveLength(3)
  expect(materialChain(library, base, 1)).toEqual({ chain: [base, rim], dropped: true })
})

test('links stay adjacent, share instance values, respect the draw budget and leave shadow and picking geometry alone', () => {
  const list = frame(16, 16).draws
  const geometry = { vertices: new Float32Array(33) }
  const subject = { geometry, material: 'base', uniforms: new Float32Array(48), instanceUniforms: { hit: 1 } }
  list.solid.draws = [subject, subject]
  const expanded = expandPasses(list, library, 3, 5)
  expect(expanded.dropped).toBe(true)
  expect(list.solid.draws.map((draw) => draw.material)).toEqual(['base', 'rim', 'wash', 'base', 'rim'])
  for (const batch of list.solid.draws) {
    expect(batch.instanceUniforms).toBe(subject.instanceUniforms)
    expect(batch.geometry).toBe(geometry)
    const features: string[] = []
    const surface = bindPass(batch, mesh, features, {})
    expect(surface.castsShadow).toBe(batch.material === 'base' ? undefined : false)
    expect(features).toEqual(batch.material === 'rim' ? ['GROW'] : [])
    if (batch.material === 'wash')
      expect(surface.passState).toMatchObject({ cull: 'none', depth: { test: 'farther', write: false } })
    expect(passOf.get(batch)?.linked).toBe(batch.material !== 'base')
  }
  expanded.release()
  expect(list.solid.draws).toEqual([subject, subject])
})
test('a chain binds one sixteen-float instance block by field name across different shaders', () => {
  const list = frame(16, 16).draws
  const geometry = { vertices: new Float32Array(33) }
  list.solid.draws = [{ geometry, material: 'base', uniforms: new Float32Array(48), instanceUniforms: { hit: 0.5 } }]
  const field = { name: 'hit', start: [0] }
  const colour = { name: 'tint', start: [1, 1, 1] }
  const first = { ...base, custom: { source: mesh, fields: [field], inputs: {} } }
  const second = { ...rim, custom: { source: mesh, fields: [colour, field], inputs: {} } }
  const entries = new Map([
    ['base', first],
    ['rim', second],
  ])
  const expanded = expandPasses(list, entries, 1, 2)
  const [one, two] = list.solid.draws.map((draw) => passOf.get(draw)!.inputs)
  const hit = one!['pass_hit'] as Float32Array
  expect(hit[0]).toBe(0.5)
  expect(hit.buffer.byteLength).toBe(16 * Float32Array.BYTES_PER_ELEMENT)
  expect(two!['pass_hit']).toBe(hit)
  expect((two!['pass_tint'] as Float32Array).buffer).toBe(hit.buffer)
  expanded.release()
})

test('warmPipelines receives all three passes for the forward mesh before the first frame', async () => {
  const warmed: string[] = []
  const owner = {
    gpu: { api: 'webgpu' },
    programs: {
      add(_sources: ShaderSource[]) {},
      async warmPipelines({ entries }: { entries: { id: string }[] }) {
        warmed.push(...entries.map((pipeline) => pipeline.id))
      },
    },
  } as unknown as RenderOwner
  materialLibrary.set(owner.programs, library)
  await warmLooks(owner, {} as Renderer, [mesh], [], new Set())
  const forward = warmed.filter(
    (id) => id.startsWith('forward mesh |') && id.includes('RETRO') && !id.includes('DEPTH_ONLY'),
  )
  expect(forward.some((id) => id.includes('cull back'))).toBe(true)
  expect(forward.some((id) => id.includes('GROW') && id.includes('cull front'))).toBe(true)
  expect(forward.some((id) => id.includes('depth farther') && !id.includes('depth write'))).toBe(true)
})
