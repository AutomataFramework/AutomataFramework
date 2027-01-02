import { historicalKey } from '../../lib/shader-history.ts'
import { modeInputs } from '../../lib/offline-shader.ts'
import { expect, expectTypeOf, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { stageCards2D, type Renderer, type SimulationView } from '@automataframework/core'
import { shaderInput } from '@automataframework/core/render'
import { modules } from '../../../../../scripts/shaders/modules.ts'
import { lampCapacity, lampCutReasons, lampPower, lantern, lookLamps, type LookLamp } from '../../../src/light/lamps.ts'
import { lightSchema, physicalSun, type Light } from '../../../src/materials/light.ts'
import { look as lookKind, qualityPresets } from '../../../src/scene.ts'
import { removedScreen } from '../../../src/appearance/schema.ts'
import type { LoweredPass, LookState } from '../../../src/look-definition/definition.ts'
import { stageView } from '../../../src/stage/cards/stage.ts'
import * as stages from '../../../src/look-engine/retro/nodes.ts'
import { lookState } from '../../../src/look-engine/state/state.ts'
import { lookNodes } from '../../../src/look-engine/graph/graph.ts'
import { lighting3D } from '../../../src/retro/light/sun.ts'
import { lights3D } from '../../../src/physical/lights/lights.ts'
import { lampRows } from '../../../src/shaders/shared/lamps.ts'
import { pointOffset, contactStart, lightLength } from '../../../src/shaders/physical/frame/layout.ts'
import { retroLightRows, retroLightLength } from '../../../src/shaders/retro/light/layout.ts'
import { films } from '../../modern/presets.ts'

const focus = { x: 0, y: 0, z: 0 }
const frame = { lighting: 'retro', limit: 4, focus, time: 0, lessMotion: false } as const
const point = (x: number, id = 'bulb') => ({
  id,
  type: 'point' as const,
  position3D: { ...focus, x },
  range: 2,
  colour: '#ffffff',
  lumens: 800,
})
const card: LookLamp = { ...lantern(focus, 'interior', 5, 3), power: { retro: 0.37, physical: 5 } }
const programKey = (line: string) => line.slice(0, line.lastIndexOf(' | '))
const programs = (): string[] => JSON.parse(readFileSync('tests/characterization/shaders-m4a-0.snap', 'utf8'))

test('C1 the look names the lighting and both retired fields are absent', () => {
  for (const schema of lightSchema.options) expect(Object.keys(schema.shape)).not.toContain('retro')
  const fields = Object.keys(Reflect.get(lookKind.schema, 'shape'))
  expect(fields).toContain('lighting')
  expect(fields).not.toContain(removedScreen)
  const shims = readFileSync('tests/no-shims.test.ts', 'utf8')
  expect(shims).not.toContain('Light.retro')
  expect(shims).not.toContain('LookSettings.' + removedScreen)
})

test('C2 one stage call keeps scene lights and frame lights together', () => {
  const calls: string[][] = []
  const state: Pick<LookState, 'stageLights'> = {
    stageLights(lights, cards) {
      expect(cards).toEqual([])
      calls.push(lights.map((light) => light.id))
    },
  }
  let withFrame = false
  const source = {
    read: () =>
      withFrame
        ? {
            front: 1,
            back: 0,
            area: { left: 0, top: 0, width: 10, height: 10 },
            cards: [],
            lights: [{ component: point(1, 'frame'), position3D: focus }],
          }
        : undefined,
  }
  const renderer = {
    plan: { moduleNames: ['2d'] },
    host: { hitFlash: true },
    shared: (key: unknown) => (key === stageCards2D ? source : {}),
  } as unknown as Renderer
  const selection = { current: () => 'plain', selected: () => ({ lighting: 'plain' }), state: () => state }
  const stage = stageView(renderer, selection as unknown as Parameters<typeof stageView>[1])
  const simulation = { shared: () => ({ flicker: {} }) } as unknown as SimulationView
  const scene = {
    objects: [{ visible: true, world: new Float32Array(16), components: { light3D: point(2, 'scene') } }],
  }
  for (const [room, cards] of [
    [true, false],
    [false, true],
    [true, true],
    [false, false],
  ] as const) {
    withFrame = cards
    stage.lights(simulation, room ? (scene as unknown as Parameters<typeof stage.lights>[1]) : undefined)
    stage.prepare()
    stage.stageLights(focus)
  }
  expect(calls).toEqual([['scene'], ['frame'], ['scene', 'frame'], []])
})

test('C3 both looks rank before the cut and report the limiting resource', () => {
  for (const lighting of ['retro', 'physical'] as const) {
    for (const order of [
      [5, 1, 6, 2, 4, 3],
      [6, 5, 4, 3, 2, 1],
    ]) {
      const result = lookLamps(
        order.map((x) => point(x)),
        [],
        { ...frame, lighting },
      )
      expect(result.lamps.map((lamp) => lamp.position3D.x)).toEqual([1, 2, 3, 4])
      expect(result.lowered).toEqual({ pass: 'lights', from: 6, to: 4, reason: lampCutReasons.level })
    }
    const tied = lookLamps([point(1, 'z'), point(-1, 'a'), point(1, 'a'), point(2)], [card], { ...frame, lighting })
    expect(tied.lamps.map((lamp) => lamp.position3D.x)).toEqual([-1, 1, 1, 2])
    expect(tied.lamps.map((lamp) => lamp.id)).toEqual(['a', 'a', 'z', 'bulb'])
    const to = lampCapacity[lighting],
      from = to + 1
    const result = lookLamps(
      Array.from({ length: from }, (_, i) => point(i)),
      [],
      { ...frame, lighting, limit: 256 },
    )
    expect(result.lamps).toHaveLength(to)
    expect(result.lowered).toEqual({ pass: 'lights', from, to, reason: lampCutReasons.capacity })
  }
  const owned = lantern({ ...focus, x: 10 }, 'none', 1000, 2)
  const selected = lookLamps([point(1)], [], { ...frame, limit: 1, focus: owned.position3D }, [owned])
  expect(selected.lamps).toEqual([owned])
})

function physical(points: LookLamp[]) {
  const lights = lights3D(qualityPresets.low, { points, film: films.day })
  lights.update(focus)
  return lights.data.slice(pointOffset(0), pointOffset(1))
}

test('C4 sun strength, range and independent powers reach the two loops', () => {
  expect(lampPower(800)).toEqual({ retro: 0.8, physical: 800 })
  const sun = { type: 'sun', id: 'sun', lux: 65000, direction3D: { ...focus, y: 1 }, colour: '#ffffff' } as const
  const vintage = lookState({ stages, retro: {}, build: lookNodes })
  vintage.stageLights([sun], [card])
  expect(vintage.settings.sun?.strength).toBe(0.65)
  expect(physicalSun(sun).power).toBe(0.65)
  const rows = lighting3D(vintage.settings, focus)
  expect(rows[3]).toBe(3)
  expect(rows[7]).toBe(Math.fround(0.37))
  const { lamps } = lookLamps([], [card], { ...frame, lighting: 'physical' })
  expect(physical(lamps)[7]).toBe(Math.fround((5 * films.day.lighting.interior) / (400 * Math.PI)))
  const light = { ...point(1), flicker: { amount: 0.5, speed: 1, seed: 0 } }
  for (const lessMotion of [false, true]) {
    const result = lookLamps([light], [], { ...frame, lighting: 'physical', time: 0.25, lessMotion })
    expect(result.lamps[0]!.power.physical).toBe(lessMotion ? 800 : 1200)
  }
})

test('C5 four disjoint rows fit each recorded uniform block', () => {
  expect(lampCapacity).toEqual({ retro: 32, physical: 240 })
  expect(lampRows).toBe(4)
  expect(retroLightRows.sunProjection.index).toBe(128)
  expect(retroLightLength * 16).toBe(2656)
  for (let limit = 0; limit <= 32; limit++)
    expect(limit * lampRows).toBeLessThanOrEqual(retroLightRows.sunProjection.index)
  for (let limit = 0; limit <= 240; limit++) {
    expect(pointOffset(limit)).toBe(contactStart(limit) * 4)
    expect(lightLength(limit)).toBe(21 + 4 * limit + 32)
  }
  expect([4, 16, 64, 240, 256].map((limit) => lightLength(limit) * 16)).toEqual([1104, 1872, 4944, 16208, 16208])
  expect(Array.from(physical([card]).slice(14))).toEqual([0, 0])
  const tagged = { ...card, reserved: [7, 11] as const }
  expect(
    Array.from(physical(lookLamps([], [{ ...card, position3D: { ...focus, x: 2 } }, tagged], frame).lamps).slice(14)),
  ).toEqual([7, 11])
  const shafts: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-5e.snap', 'utf8'))
  const record = [...programs(), ...shafts]
  for (const { source, mode } of Object.values(modules)) {
    const input = modeInputs(source, mode ? [mode] : []).find((item) => item.name === 'lights')
    if (!input) continue
    const lines = record.filter(
      (line) => line.includes(' | ' + source.name + ' | ') && (!mode || line.includes(' | ' + mode + ' | ')),
    )
    expect(lines.length, source.name).toBeGreaterThan(0)
    const limits = new Set(lines.map((line) => Number(/lights=(\d+)/.exec(line)?.[1] ?? 0)))
    for (const lights of limits) {
      const length = mode !== 'RETRO' && lights ? lightLength(lights) : retroLightLength
      const values = new Float32Array(source === modules.lightShafts!.source ? pointOffset(0) : length * 4)
      const binding = shaderInput(input, { lights })
      binding.set(values)
      expect(values.byteLength).toBeLessThanOrEqual(16384)
    }
  }
})

test('C6 only the shared lamp slots index lamp rows', () => {
  const root = 'packages/3d/src/shaders'
  const direct =
    /\b(?:lampRows|pointRows|vintagePointRows|retroPointRows)\b|\b(?:lights|lamps)(?:\.element)?\(\s*(?:\d+|(?:index|i|lamp)\.mul)|\b(?:lamps|lights)\[/
  for (const file of new Bun.Glob('**/*.ts').scanSync(root)) {
    if (file.replaceAll('\\', '/') === 'shared/lamps.ts') continue
    const code = readFileSync(join(root, file), 'utf8')
    const expressions = code.replace(
      /^.*(?:import |const (?:pointStride|lampEnd|pointOffset|contactStart) = |each: lampRows).*$/gm,
      '',
    )
    expect(expressions, file).not.toMatch(direct)
  }
  for (const path of ['shared/shadows', 'retro/light'])
    expect(readFileSync(join(root, path, 'slots.ts'), 'utf8')).toContain('lampSlots(lights, index')
})

test('C7 both arrays carry the spot axis and outer cosine', () => {
  const spot: Light = {
    ...point(2),
    type: 'spot',
    direction3D: { x: 0, y: -2, z: 0 },
    cone: { inner: 0.75, outer: 0.5 },
  }
  const vintage = lookState({ stages, retro: {}, build: lookNodes })
  vintage.stageLights([spot], [])
  const rows = lighting3D(vintage.settings, focus)
  const other = physical(lookLamps([spot], [], { ...frame, lighting: 'physical' }).lamps)
  for (const data of [rows, other]) expect(Array.from(data.slice(8, 12))).toEqual([0, -2.75, 0, 0.5])
  expect(Array.from(rows.slice(14, 16))).toEqual([0, 0])
})

const unexpected = () => {
  throw Error('Unexpected binding')
}

test('forward programs require one supported mode before reading any bindings', () => {
  const sources = new Set(
    Object.values(modules)
      .filter((item) => item.mode)
      .map((item) => item.source),
  )
  expect(sources.size).toBe(7)
  for (const source of sources) {
    const unsupported = ['RETRO', 'PHYSICAL'].filter((mode) => !source.features.includes(mode))
    for (const features of [[], ['RETRO', 'PHYSICAL'], ...unsupported.map((mode) => [mode])])
      expect(() =>
        source.build({ choice: { features, parameters: {} }, globals: unexpected, input: unexpected }),
      ).toThrow('Expected one supported shading mode')
  }
})

test('C8 both modes of three orthographic shaders have programs on both backends', () => {
  const lines = programs()
  for (const lighting of ['PHYSICAL', 'RETRO'])
    for (const kind of ['sprite', 'mesh', 'splat']) {
      const { source } = modules[kind + ' ' + lighting]!
      expect(source.features).toContain('ORTHOGRAPHIC')
      for (const backend of ['webgpu', 'webgl2'])
        expect(
          lines.some(
            (line) =>
              line.startsWith(backend + ' | ' + source.name + ' | ') &&
              line.includes(' | ' + lighting + ' | ') &&
              line.includes(' | ORTHOGRAPHIC | '),
          ),
        ).toBe(true)
    }
})

test('C9 ordinary lamp programs retain both hashes without a radial feature', () => {
  const lines = programs().filter((line) => / \| forward (mesh|scene|sprite|splat) \| /.test(line))
  const ordinary = lines.filter((line) => !line.includes(' | RADIAL | ') && !line.includes(' | CARD | '))
  // Pin the complete ordered keys and shader pairs from main through #697.
  expect(ordinary).toHaveLength(1164)
  expect(
    createHash('sha256')
      .update(JSON.stringify(ordinary.map(historicalKey)))
      .digest('hex'),
  ).toBe('11d229be1b1c11de50ce276d50d85fb205811f59fc12e1ff5f889f88c31a87cd')
  for (const line of ordinary) expect(line).not.toContain('RADIAL')
  for (const line of lines) expect(line).toMatch(/ \| [a-f0-9]{64} [a-f0-9]{64}$/)
})

test('RL-5 adds only lit orthographic sprite variants with an ordinary counterpart', () => {
  const lines = programs()
  const keys = new Set(lines.map(programKey))
  const radial = lines.filter((line) => line.includes('RADIAL'))
  expect(radial).toHaveLength(60)
  expect(keys.size).toBe(lines.length)
  for (const line of radial) {
    expect(line).toMatch(/^(webgpu|webgl2) \| forward sprite \| /)
    expect(line).toContain(' | ORTHOGRAPHIC | ')
    expect(line).not.toMatch(/DEPTH_ONLY|UNLIT/)
    expect(keys.has(programKey(line).replace(' | RADIAL', ''))).toBe(true)
  }
})

const surfaceProgram = /^(webgpu|webgl2) \| (plain|forward) (mesh|splat) surface \{/
test('M4A.1aa adds painted and torn figures without changing the 2,002 earlier programs', () => {
  const lines = programs()
  const previous = lines.filter((line) => !surfaceProgram.test(line))
  expect(previous).toHaveLength(2002)
  expect(
    createHash('sha256')
      .update(JSON.stringify(previous.map(historicalKey), null, 2) + '\n')
      .digest('hex'),
  ).toBe('3cd9feb3d491ee68ecb56cc16da53c096abd63a89708103c283f8e97706ebb16')
  const surfaces = lines.filter((line) => surfaceProgram.test(line))
  expect(surfaces).toHaveLength(12)
  for (const api of ['webgpu', 'webgl2'])
    for (const mode of ['PLAIN', 'RETRO', 'PHYSICAL'])
      for (const kind of ['mesh', 'splat']) {
        const name = mode === 'PLAIN' ? 'plain' : 'forward'
        const line = surfaces.find(
          (entry) =>
            entry.startsWith(api + ' | ' + name + ' ' + kind + ' surface ') &&
            (mode === 'PLAIN' || entry.includes(' | ' + mode + ' | ')),
        )
        expect(line).toContain('"paint":[0,1,2,3],"wear":[2]')
        expect(line).toMatch(/ \| [a-f0-9]{64} [a-f0-9]{64}$/)
      }
})

test('M4A.1m adds a card variant for every late mesh and leaves earlier programs intact', () => {
  const lines = programs()
  const cards = lines.filter((line) => line.includes(' | CARD | '))
  const previous = lines.filter((line) => !line.includes(' | CARD | ') && !surfaceProgram.test(line))
  const late = previous.filter((line) => / \| forward mesh \| /.test(line) && line.includes(' | LATE | '))
  expect(cards).toHaveLength(72)
  expect(cards.map((line) => programKey(line).replace(' | CARD', ''))).toEqual(late.map(programKey))
  expect(
    createHash('sha256')
      .update(JSON.stringify(previous.map(historicalKey), null, 2) + '\n')
      .digest('hex'),
  ).toBe('345f50b48d4eccafca47becfffd113d551c7b71d072240fdd9f8e3742c62211a')
})

test('C10 lowered entries have exactly four fields', () => {
  expectTypeOf<keyof LoweredPass>().toEqualTypeOf<'pass' | 'from' | 'to' | 'reason'>()
  const { lowered } = lookLamps([point(1)], [], { ...frame, limit: 0 })
  expect(Object.keys(lowered!).toSorted()).toEqual(['from', 'pass', 'reason', 'to'])
})

test('C11 shared shader files stay on the agreed list', () => {
  expect(readdirSync('packages/core/src/render/shaders').toSorted()).toEqual([
    'bayer.ts',
    'colour-matrix.ts',
    'colour.ts',
    'depth.ts',
    'display.ts',
    'grade.ts',
    'owner.ts',
    'palette-snap.ts',
    'quad-card.ts',
    'sharpen.ts',
    'target-writer.ts',
  ])
})
