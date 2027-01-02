import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { extendLook, look, plainLook, type Batch, type DrawList, type LookSettings } from '@automataframework/3d'
import { createLook, extendLook as derive, vintage } from '@automataframework/3d/look'
import type { RenderType } from '@automataframework/core'
import { definitionOf, type ViewControls } from '../../../src/look-definition/definition.ts'
import { extendState } from '../../../src/look-definition/state.ts'
import { adaptLook3D } from '../../../src/look/adapter.ts'
import { lookState, type GraphContext } from '../../../src/look-engine/state/state.ts'
import * as stages from '../../../src/look-engine/retro/nodes.ts'
import { figures3D } from '../../../src/retro/figures/splats.ts'
import { figureStyle } from '../../../src/render-graph/figures.ts'
import { plainFigures } from '../../../src/figure-draw/render/pass.ts'
import { finishScreen } from '../../../src/render-graph/finish.ts'
import { splat, mesh } from '../../../src/shaders/forward/programs.ts'
import { offlineShader } from '../../lib/offline-shader.ts'

const owner = { gpu: { api: 'webgl2' } } as RenderType<'owner'>
const controls = {} as ViewControls
const style = { colour: '#02ABf0', depthShare: 0.12, depthFloor: 0.4 }

test('figure hooks chain by kind and register distinct shaders without changing the base', async () => {
  const base = createLook(vintage)
  const first = extendLook(base, {
    name: 'points',
    figure: (kind, source) => (kind === 'splat' ? { ...source, name: 'points' } : source),
  })
  const wrapped = derive(first, { name: 'middle', nodes: (nodes) => nodes })
  const last = derive(wrapped, {
    name: 'ink',
    figure: (kind, source) => ({ ...source, name: kind + ' over ' + source.name }),
  })
  const [original, points, ink] = await Promise.all(
    [base, first, last].map((item) => definitionOf(item)!.load(owner, controls, null)),
  )
  expect(original!.figures).toEqual({ splat, mesh })
  expect(points!.figures!.mesh).toBe(mesh)
  expect(points!.figures!.splat.name).toBe('points')
  expect(ink!.figures!.splat.name).toBe('splat over points')
  expect(ink!.figures!.mesh.name).toBe('mesh over ' + mesh.name)
  await original!.prepare!(null, async () => new Blob())
  for (const source of [points!.figures!.splat, ink!.figures!.splat, ink!.figures!.mesh]) {
    expect(ink!.sources!.filter((item) => item === source)).toHaveLength(1)
    expect(original!.sources).not.toContain(source)
  }
  for (const source of original!.sources!) expect(ink!.sources).toContain(source)
})

test('plain lighting derives its own pair and keeps the original look intact', async () => {
  const base = plainLook()
  const changed = extendLook(base, {
    name: 'flat',
    figure: (kind, source) => ({ ...source, name: 'flat ' + kind }),
  })
  const original = await definitionOf(base)!.load(owner, controls, null)
  const derived = await definitionOf(changed)!.load(owner, controls, null)
  expect(original.figures).toBe(plainFigures)
  expect(derived.figures!.mesh.name).toBe('flat mesh')
  expect(derived.figures!.splat.name).toBe('flat splat')
  expect(derived.sources).toEqual([derived.figures!.splat, derived.figures!.mesh])
})

function graph(settings: LookSettings, figures?: GraphContext['figures'], secondary = false) {
  let result!: GraphContext
  const state = lookState({
    stages,
    retro: {},
    build(_owner, _features, context) {
      result = context
      return []
    },
  })
  const frame = adaptLook3D(settings, 'low', false)
  state.configure(frame)
  const view = figures
    ? extendState(
        extendState(state, { name: 'first', figure: (kind, source) => (kind === 'mesh' ? figures.mesh : source) }),
        {
          name: 'second',
          figure: (kind, source) => (kind === 'splat' ? figures.splat : source),
        },
      )
    : state
  if (secondary) view.secondaryNodes!(owner, () => frame, true, false)
  else view.nodes(owner, settings, frame.passes, false)
  return result
}

test('main and secondary figure commands use both selected sources', () => {
  const shaders = { splat: { ...splat, name: 'points' }, mesh: { ...mesh, name: 'surface' } }
  const frame = { projection: new Float32Array(16) } as DrawList
  for (const secondary of [false, true]) {
    const { retro } = graph({ ...vintage, outline: style }, shaders, secondary)
    expect(retro.outline).toEqual(style)
    const draw = figures3D(retro)
    for (const pass of ['splat', 'mesh'] as const) {
      const batch: Batch = {
        geometry: { vertices: new Float32Array(), program: { pass } },
        uniforms: new Float32Array(32),
      }
      expect(draw(batch, frame, 160, 90).shader).toBe(shaders[pass])
    }
  }
})

test('look files validate optional footprint and outline settings', () => {
  const value = { ...vintage, splatFootprint: 'disk', outline: style }
  expect(look.schema.parse(value)).toMatchObject({ splatFootprint: 'disk', outline: style })
  expect(look.schema.safeParse({ ...value, splatFootprint: 'square' }).success).toBe(false)
  for (const outline of [
    { colour: '#123' },
    { colour: '123456' },
    { colour: '#xyzxyz' },
    { depthShare: -1 },
    { depthFloor: -1 },
  ])
    expect(look.schema.safeParse({ ...value, outline }).success).toBe(false)
  expect(look.schema.safeParse({ ...value, outline: { depthShare: 0, depthFloor: 0 } }).success).toBe(true)
})

test('cached disks follow features and inputs linked after the first draw', () => {
  const features = ['RETRO']
  let inputs: typeof splat.inputs = []
  const base = {
    ...splat,
    features,
    get inputs() {
      return inputs
    },
  }
  const styledSplat = () => figureStyle({ mesh, splat: base }, { ...vintage, splatFootprint: 'disk' }).splat
  const disk = styledSplat()
  expect(disk.features).toEqual(['RETRO', 'DISK_FOOTPRINT'])
  expect(disk.inputs).toEqual([])
  features.push('PHYSICAL')
  inputs = [{ name: 'sky', type: 'cube' }]
  expect(styledSplat()).toBe(disk)
  expect(disk.features).toEqual(['RETRO', 'PHYSICAL', 'DISK_FOOTPRINT'])
  expect(disk.inputs).toEqual(inputs)
  expect(features).toEqual(['RETRO', 'PHYSICAL'])
})

test('a disk declares and selects its footprint once even when supplied by the caller', () => {
  const features = ['SKINNED', 'DISK_FOOTPRINT']
  const base: typeof splat = {
    ...plainFigures.splat,
    features,
    build(context) {
      expect(context.choice.features).toEqual(['SKINNED', 'DISK_FOOTPRINT'])
      return plainFigures.splat.build(context)
    },
  }
  const disk = figureStyle({ mesh, splat: base }, { ...vintage, splatFootprint: 'disk' }).splat
  expect(disk.features).toEqual(['SKINNED', 'DISK_FOOTPRINT'])
  offlineShader(disk, true, ['SKINNED'], 4, 'skinnedSplat')
  offlineShader(disk, true, features, 4, 'skinnedSplat')
  expect(features).toEqual(['SKINNED', 'DISK_FOOTPRINT'])
  features.push('DISK_FOOTPRINT')
  expect(disk.features).toEqual(['SKINNED', 'DISK_FOOTPRINT'])
  offlineShader(disk, true, features, 4, 'skinnedSplat')
})

const hash = (text: string) => createHash('sha256').update(text).digest('hex')
for (const webgl of [false, true]) {
  const compilePlain = (source: typeof splat) => offlineShader(source, webgl, ['SKINNED'], 4, 'skinnedSplat')
  const api = webgl ? 'GLSL' : 'WGSL'
  test(api + ' disks change both stages and explicit ellipses retain the original program', () => {
    const standard = graph(vintage).figures!.splat
    const ellipse = graph({ ...vintage, splatFootprint: 'elliptical' }).figures!.splat
    const disk = graph({ ...vintage, splatFootprint: 'disk' }).figures!.splat
    expect(standard).toBe(splat)
    expect(ellipse).toBe(standard)
    expect(standard.features).not.toContain('DISK_FOOTPRINT')
    expect(disk.features).toContain('DISK_FOOTPRINT')
    const plain = figureStyle(plainFigures, { ...vintage, splatFootprint: 'disk' })
    expect(compilePlain(plain.splat).fragment).not.toBe(compilePlain(plainFigures.splat).fragment)
    for (const lighting of ['RETRO', 'PHYSICAL']) {
      const compileSplat = (source: typeof splat) => offlineShader(source, webgl, [lighting], 4, 'skinnedSplat')
      const baseline = compileSplat(splat)
      const circle = compileSplat(disk)
      const restored = compileSplat(ellipse)
      for (const stage of ['vertex', 'fragment'] as const) {
        expect(hash(restored[stage])).toBe(hash(baseline[stage]))
        expect(hash(circle[stage])).not.toBe(hash(baseline[stage]))
        expect(circle[stage]).not.toMatch(/undefined|NaN/)
      }
    }
  })
  function compile(outline?: LookSettings['outline']) {
    const { source, choice } = finishScreen('colour', new Float32Array(), true, false, false, undefined, false, outline)
    return hash(
      offlineShader(
        {
          ...source,
          build: (context) =>
            source.build({ ...context, choice: { features: choice.features, parameters: choice.parameters ?? {} } }),
        },
        webgl,
        choice.features,
        4,
        'screen',
      ).fragment,
    )
  }
  test(api + ' outline colour and both depth thresholds specialize only the selected finish', () => {
    const original = compile()
    expect(compile({ colour: '#100f20', depthShare: 0.05, depthFloor: 0.02 })).toBe(original)
    for (const option of [{ colour: style.colour }, { depthShare: style.depthShare }, { depthFloor: style.depthFloor }])
      expect(compile(option)).not.toBe(original)
    expect(compile()).toBe(original)
  })
}
