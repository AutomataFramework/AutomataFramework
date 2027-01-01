import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createSimulationHost, firstUid, writeContent } from '@automataframework/core'
import type { InputValue } from '@automataframework/core/render'
import { Matrix4 } from 'three/webgpu'
import { material } from '../src/materials/material.ts'
import { recipes, stockMaterial } from '../src/look/stock.ts'
import { expandPasses, materialChain } from '../src/material-draw/passes/chain.ts'
import { bindPass } from '../src/material-draw/passes/draw.ts'
import { mesh, splat } from '../src/shaders/forward/programs.ts'
import { frame } from './features/render-graph/frame.ts'
import { drawBox } from '../src/draw/commands.ts'
import { drawing3D } from '../src/draw/draw.ts'
import { batchStore3D } from '../src/geometry/batches.ts'
import { liveFigures3D } from '../src/figure-draw/prepare.ts'
import { draws, drawFigure } from '../src/figure-draw/submit.ts'
import { registerFigure, compose } from '../src/scene.ts'
import { meshRays } from '../src/picking/meshes.ts'
import { geometryFor } from '../src/figure-draw/render/geometry.ts'
import { recipeFigure } from './engine/recipe-figure.ts'
import { rig } from './features/figure-live/parts.ts'
import { fixtureRenderer } from './lib/renderer.ts'

const names = ['outline-hull', 'outline-through-wall', 'hit-flash', 'rim-highlight', 'x-ray']
const library = new Map(recipes.map((file) => [file.id, { material: stockMaterial(file.id) }]))

test('the material station ships five complete canonical two-pass recipes', () => {
  expect(library.size).toBe(10)
  for (const file of recipes) {
    const parsed = material.schema.parse(file)
    expect(stockMaterial(file.id)).toEqual(parsed)
    expect(file.uid).toBe(firstUid('material3D', file.id))
    const canonical = writeContent(material, parsed)
    for (const folder of ['packages/3d/presets/materials/', 'packages/examples-3d/looks/public/content/'])
      expect(readFileSync(folder + file.id + '.json', 'utf8').replaceAll('\r\n', '\n')).toBe(canonical)
  }
  for (const id of names) {
    const first = library.get(id)!
    const second = library.get(id + '-pass')!
    expect(materialChain(library, first, 3)).toEqual({ chain: [first, second], dropped: false })
    expect(first.material.nextPass).toBe(second.material.id)
    expect(second.material.nextPass).toBeUndefined()
    expect(second.material.shading).toBe('unlit')
    const list = frame(16, 16).draws
    const base = { geometry: { vertices: new Float32Array(33) }, material: id, uniforms: new Float32Array(48) }
    list.solid.draws = [base]
    const off = expandPasses(list, library, 0, 2)
    expect(off.dropped).toBe(true)
    expect(list.solid.draws).toEqual([base])
    off.release()
    const active = expandPasses(list, library, 1, 2)
    expect(active.dropped).toBe(false)
    expect(list.solid.draws.map((batch) => batch.material)).toEqual([id, id + '-pass'])
    active.release()
    expect(list.solid.draws).toEqual([base])
  }
})

test('only visible pixels write the low stencil bit and hidden pixels test just that bit', () => {
  expect(stockMaterial('outline-through-wall').stencil).toEqual({ reference: 1, writeMask: 1, pass: 'replace' })
  expect(stockMaterial('outline-through-wall-pass')).toMatchObject({
    grow: 0.02,
    depth: { test: 'farther', write: false },
    stencil: { reference: 1, compare: 'notEqual', readMask: 1, writeMask: 0 },
  })
  expect(stockMaterial('outline-hull-pass')).toMatchObject({ grow: 0.02, faces: 'back' })
  expect(stockMaterial('x-ray-pass').depth).toEqual({ test: 'farther', write: false })
})

test('splat batches keep their original draw without a linked recipe pass', () => {
  for (const id of ['hit-flash', 'rim-highlight']) {
    const list = frame(16, 16).draws
    const batch = {
      material: id,
      geometry: { vertices: new Float32Array(33), program: { pass: 'splat' as const } },
      uniforms: new Float32Array(48),
    }
    list.solid.draws = [batch]
    const expanded = expandPasses(list, library, 1, 2)
    expect(list.solid.draws).toHaveLength(1)
    expect(list.solid.draws[0]).toBe(batch)
    expect(expanded.dropped).toBe(false)
    const features: string[] = []
    bindPass(batch, splat, features, {})
    expect(features).not.toContain('PASS_COLOUR')
    expanded.release()
  }
})

test('a linked overlay only binds colour on shaders that support it', () => {
  const list = frame(16, 16).draws
  list.solid.draws = [
    { material: 'rim-highlight', geometry: { vertices: new Float32Array(33) }, uniforms: new Float32Array(48) },
  ]
  const expanded = expandPasses(list, library, 1, 2)
  const features: string[] = []
  const inputs: Record<string, InputValue> = {}
  bindPass(list.solid.draws[1], splat, features, inputs)
  expect(features).toEqual([])
  expect(inputs.passColour).toBeUndefined()
  expanded.release()
})

test('flash and rim read independent scalar slots and default to no contribution', () => {
  for (const strengthSlot of [-1, 16, 1.5])
    expect(material.schema.safeParse({ ...recipes[0], overlay: { strengthSlot } }).success).toBe(false)
  for (const [index, id] of ['hit-flash', 'rim-highlight'].entries()) {
    for (const strength of [undefined, 0, 0.5, 1]) {
      const list = frame(16, 16).draws
      const instanceUniforms: Record<string, number> = { [1 - index]: 1 }
      if (strength !== undefined) instanceUniforms[index] = strength
      list.solid.draws = [
        {
          material: id,
          instanceUniforms,
          geometry: { vertices: new Float32Array(33) },
          uniforms: new Float32Array(48),
        },
      ]
      const expanded = expandPasses(list, library, 1, 2)
      const inputs: Record<string, InputValue> = {}
      const features: string[] = []
      const { passState } = bindPass(list.solid.draws[1], mesh, features, inputs)
      expect(passState?.blend).toBe('add')
      expect(features.includes('FRESNEL')).toBe(index === 1)
      expect(inputs.passColour).toEqual([...(index ? [0.3, 0.86, 1] : [1, 1, 1]), strength ?? 0])
      expanded.release()
    }
  }
})

test('the original figure and wall remain the nearest pick on their respective sides', () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const backend = batchStore3D()
  const drawing = drawing3D(renderer, backend)
  const live = liveFigures3D(host, backend, draws(host))
  registerFigure(host, 'guard', recipeFigure(), rig)
  const ray = { origin3D: { x: 0, y: 0, z: 4 }, direction3D: { x: 0, y: 0, z: -1 } }
  for (const id of names)
    for (const z of [1, -1]) {
      drawing.begin()
      drawBox(renderer, { position3D: { x: 0, y: 0, z: 0 }, owner: 21 })
      drawFigure(renderer, 'guard', { matrices: [...compose({ x: 0, y: 0, z })] }, { material: id, owner: 31 })
      const list = drawing.list(Float32Array.from(new Matrix4().elements), () => {})
      const expanded = expandPasses(list, library, 1, 3)
      const wall = geometryFor(list.solid.draws[0]!.geometry, false, false)
      const pick = meshRays(list, new Matrix4())
      const surface = pick.originalHit(ray, 31)
      expect(surface.hit?.position3D.z).toBeCloseTo(z + 0.26)
      expect(surface.hit!.distance < pick(ray, 21)!.distance).toBe(z > 0)
      expect(pick.originalHit({ ...ray, origin3D: { ...ray.origin3D, x: 0.27 } }, 31).id).toBe(0)
      wall.dispose()
      expanded.release()
    }
  live.close()
})
