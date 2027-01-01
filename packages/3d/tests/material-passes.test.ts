import { detailView } from '../src/detail-levels/blend.ts'
import { meshLevels } from '../src/draw/load/levels.ts'
import { expect, test } from 'bun:test'
import type { Renderer } from '@automataframework/core'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { Matrix4, Mesh, Scene, Camera, Vector4 } from 'three/webgpu'
import { drawing3D } from '../src/draw/draw.ts'
import { drawBox } from '../src/draw/commands.ts'
import { geometryFor } from '../src/figure-draw/render/geometry.ts'
import { batchStore3D } from '../src/geometry/batches.ts'
import { ownerDraw, solidOwners } from '../src/render-graph/order/owners.ts'
import { meshRays } from '../src/picking/meshes.ts'
import { fixtureRenderer } from './lib/renderer.ts'
import { manifest } from './lib/blockout/game.ts'
import { material } from '../src/materials/material.ts'
import { passes } from '../src/appearance/passes.ts'
import { lookPresets } from '../src/look/appearance-settings.ts'
import { materialChain, expandPasses, passOf } from '../src/material-draw/passes/chain.ts'
import { bindPass } from '../src/material-draw/passes/draw.ts'
import { prepareMaterials } from '../src/material-draw/instances.ts'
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

test('a reduced mesh keeps its linked material and shadow policy', () => {
  const view = frame(16, 16)
  view.draws.projection.set(new Matrix4().elements)
  const geometry = { vertices: new Float32Array(33) }
  const reduced = { vertices: new Float32Array(11) }
  meshLevels.set(geometry, {
    radius: 1,
    levels: [
      { geometry, error: 0 },
      { geometry: reduced, error: 0.01 },
    ],
  })
  const uniforms = new Float32Array(48)
  uniforms.set(new Matrix4().elements)
  view.draws.solid.draws = [{ geometry, material: 'base', uniforms }]
  const expanded = expandPasses(view.draws, library, 2, 3)
  const detail = detailView()
  detail.apply(view, false)
  const [, outline, silhouette] = view.draws.solid.draws
  expect(outline!.geometry).toBe(reduced)
  const features: string[] = []
  expect(bindPass(outline, mesh, features, {})).toMatchObject({ castsShadow: false, passState: { cull: 'front' } })
  expect(features).toContain('GROW')
  expect(bindPass(silhouette, mesh, [], {}).passState?.depth).toEqual({ test: 'farther', write: false })
  detail.release()
  expanded.release()
})

test('link order is stable and a cycle cannot draw the same material twice', () => {
  expect(materialChain(library, base, 3)).toEqual({ chain: [base, rim, wash], dropped: false })
  const loop = new Map(library)
  loop.set('wash', entry('wash', { nextPass: 'base' }))
  expect(materialChain(loop, base, 3)).toEqual({ chain: [base, rim, loop.get('wash')!], dropped: false })
  expect(materialChain(new Map(), base, 0)).toEqual({ chain: [base], dropped: false })
  expect(materialChain(loop, base, 2).dropped).toBe(false)
  expect(materialChain(library, base, 1)).toEqual({ chain: [base, rim], dropped: true })
})

test('plain lighting ignores links and standalone growth even with a positive pass budget', () => {
  const list = frame(16, 16).draws
  const owner = { programs: {} } as RenderOwner
  materialLibrary.set(owner.programs, library)
  const batch = { geometry: { vertices: new Float32Array(33) }, material: 'rim', uniforms: new Float32Array(48) }
  list.solid.draws = [batch]
  const prepared = prepareMaterials(owner, list, 1, 3, 'plain')!
  expect(prepared.dropped).toBe(false)
  expect(list.solid.draws).toEqual([batch])
  expect(passOf.get(list.solid.draws[0]!)).toBeUndefined()
  prepared.release()
})

const ray = (x: number) => ({ origin3D: { x, y: 0, z: 2 }, direction3D: { x: 0, y: 0, z: -1 } })

test('standalone effects preserve box owners and the original surface beside instanced boxes', async () => {
  const renderer = fixtureRenderer()
  const drawing = drawing3D(renderer, batchStore3D())
  const files = [entry('grown', { grow: 0.2 }), entry('deep', { depth: {} }), entry('inside', { faces: 'back' })]
  const entries = new Map(files.map((file) => [file.material.id, file]))
  const content = files.map(({ material: { id } }) => ({ id, kind: 'material3D', path: id + '.json' }))
  await drawing.load(
    { manifest: { ...manifest, content }, read: async () => new Blob() },
    new Map(files.map(({ material: file }) => [file.id, file])),
  )
  drawing.begin()
  const materials = ['grown', 'deep', 'inside', undefined]
  for (const [index, name] of materials.entries())
    for (const side of [0, 1]) {
      const x = index * 4 + side * 2
      drawBox(renderer, {
        position3D: { x, y: 0, z: 0 },
        owner: 10 + x,
        shading: 'lit',
        ...(name && { material: name }),
      })
    }
  const list = drawing.list(Float32Array.from(new Matrix4().elements), () => {})
  expect(list.solid.draws).toHaveLength(7)
  const expanded = expandPasses(list, entries, 0, 10)
  const geometry = geometryFor(list.solid.draws[0]!.geometry, false, false)
  const pick = meshRays(list, new Matrix4())
  for (let x = 0; x < 16; x += 2) {
    const result = pick.originalHit(ray(x), 10 + x)
    expect(result.id).toBe(10 + x)
    expect(result.hit?.position3D.z).toBeCloseTo(0.5)
    if (x < 12) expect(pick.originalHit(ray(x + 0.6), 10 + x).id).toBe(0)
  }
  expanded.release()
  geometry.dispose()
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
    expect(bindPass(batch, mesh, [], {}).passState).toBe(surface.passState)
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

test('linked draws preserve the previous owner, share depth and resume writing for the next solid', () => {
  const scene = new Scene()
  const wall = new Mesh()
  const outline = new Mesh()
  const next = new Mesh()
  wall.renderOrder = 1
  outline.renderOrder = 2
  next.renderOrder = 3
  scene.add(next, wall, outline)
  const live = { name: 'owner' }
  const depth = { name: 'depth' }
  const colour = { name: 'colour' }
  const target = { viewport: new Vector4(), parts: [colour, live], depth }
  let current = target
  const labels = new Map([[live, 0]])
  const writes: number[] = []
  const renderer = {
    autoClear: true,
    getRenderTarget: () => current,
    setRenderTarget(value: typeof target) {
      current = value
    },
    render() {
      expect(current.depth).toBe(depth)
      expect(current.parts[0]).toBe(colour)
      if (this.autoClear) labels.set(live, 0)
      for (const child of scene.children) {
        labels.set(current.parts[1]!, child.renderOrder)
        writes.push(labels.get(live)!)
      }
    },
  }
  const owner = {
    renderer,
    targets: { get: (name: string) => target.parts.find((part) => part.name === name) ?? depth },
    target: (parts: typeof target.parts, buffer: typeof depth) => ({ parts, depth: buffer, viewport: new Vector4() }),
    texture: () => ({ name: 'owner', destroy() {} }),
  } as unknown as RenderOwner
  const pass = solidOwners(owner, ['colour', 'owner'], 'depth')
  ownerDraw(owner, outline, { linked: true }, {}, mesh, {})
  pass.draw(scene, new Camera(), frame(16, 16).draws)
  expect(writes).toEqual([1, 1, 3])
  expect(current).toBe(target)
  expect(renderer.autoClear).toBe(true)
  expect(scene.children).toEqual([next, wall, outline])
  pass.destroy()
})
