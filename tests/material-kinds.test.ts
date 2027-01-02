import { retroDefaults } from '../packages/3d/src/look-engine/grid/settings.ts'
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import {
  checkProject,
  contentValue,
  coreKinds,
  firstUid,
  projectKinds,
  readContent,
  shader,
  shaderKind,
  upgradeFiles,
  writeContent,
} from '@automataframework/core'
import { material, lightSchema, sceneKinds } from '@automataframework/3d/scene'
import { registrationOf } from '../packages/core/src/content-set/registry.ts'
import { kindOf, text } from './lib/content-files.ts'
import { contentKinds } from './lib/content-kinds.ts'
import { loadStockTextures } from '../packages/3d/src/look/textures.ts'
import { stockMaterial, recipes } from '../packages/3d/src/look/stock.ts'
import { retroSceneOffset } from '../packages/3d/src/shaders/retro/scene/layout.ts'
import { surfaceMaterials } from '../packages/3d/src/built-scene/material.ts'
import { calibrationSphere } from '../packages/3d/tests/fixtures/calibration/sphere.ts'
import { materialBinding } from '../packages/3d/src/material-draw/bind.ts'
import { mapRows } from '../packages/3d/src/shaders/shared/layout.ts'
import { physicalSurface } from '../packages/3d/src/physical/materials/file.ts'
import { surfaceData } from '../packages/3d/src/look-engine/surface/settings.ts'
import { passes3D, prepareMaterial3D } from '../packages/3d/src/retro/figures/order.ts'
import * as stages from '../packages/3d/src/look-engine/retro/nodes.ts'
import { lookState } from '../packages/3d/src/look-engine/state/state.ts'
import { lookNodes } from '../packages/3d/src/look-engine/graph/graph.ts'
import { lookLamps } from '../packages/3d/src/light/lamps.ts'
import { lighting3D } from '../packages/3d/src/retro/light/sun.ts'
import { physicalSun } from '../packages/3d/src/materials/light.ts'
import { suns } from '../packages/3d/tests/modern/presets.ts'
import { type Sun } from '../packages/3d/src/sky/gradient/sky.ts'

for (const [name, sample] of [
  ['material3D', 'blue-clay'],
  ['shader', 'ink'],
] as const) {
  test(name + ' upgrades once and exposes a JSON editor schema', () => {
    const source = text('docs/examples/' + sample + '.json')
    const { uid, ...before } = JSON.parse(source)
    const kind = kindOf(name)
    const path = 'content/' + sample + '.json'
    const files = {
      'automata.json': { format: 2, id: 'game', content: [{ path, id: sample, kind: name }] },
      [path]: before,
    }
    const changes = upgradeFiles(files, contentKinds)
    expect(uid).toBe(firstUid(name, sample))
    expect(writeContent(kind, changes[path])).toBe(source)
    expect(upgradeFiles({ ...files, ...changes }, contentKinds)).toEqual({})
    expect(readContent(kind, { ...before, format: 2 }).ok).toBe(false)
    const json = JSON.stringify(registrationOf(name, kind).shape)
    expect(json).not.toContain('~standard')
    expect(JSON.parse(json)).toMatchSnapshot()
  })
}

for (const name of ['look3D', 'atmosphere3D'] as const) {
  test(name + ' exposes a plain JSON editor schema', () => {
    const shape = registrationOf(name, kindOf(name)).shape
    const json = JSON.stringify(shape)
    expect(json).not.toContain('~standard')
    expect(JSON.parse(json)).toEqual(shape)
    expect(JSON.parse(json).properties.kind.const).toBe(name)
  })
}

const origin = { x: 0, y: 0, z: 0 }
const eye = { x: 0, y: 0, z: 3 }
function vintage(surface: ReturnType<typeof prepareMaterial3D>) {
  const draw = passes3D([surface], retroDefaults)
  const program = { pass: 'mesh', vertex: '', fragment: '', wgsl: '' } as const
  const frame = { projection: new Float32Array(16), solid: { program, background: [], draws: [] }, faded: [] }
  const blocks: Float32Array[] = []
  const capture = ({ data }: { data: Float32Array }) => blocks.push(data)
  draw(frame, { position3D: eye, target3D: origin }, 64, 64, capture).finish(capture)
  expect(blocks).toHaveLength(1)
  return { vertices: surface.vertices, material: surface.material, uniforms: blocks[0] }
}

test('Both looks bind the same 22 stock materials at every wear level', async () => {
  const folder = 'packages/3d/presets/materials/'
  const names = Object.keys(surfaceMaterials)
  expect(names).toHaveLength(22)
  expect(readdirSync(folder).toSorted()).toEqual(
    [...names, 'skin', 'eyes', ...recipes.map((file) => file.id)].map((name) => name + '.json').toSorted(),
  )
  const pictures = await loadStockTextures(
    async (path) => new Blob([readFileSync('packages/3d/presets/textures/' + path)]),
    names.flatMap((name) => Object.values(stockMaterial(name).maps).filter((key): key is string => !!key)),
  )
  const overrides = JSON.parse(text('packages/examples-3d/modern/public/content/materials.json'))
  for (const name of names) {
    const source = text(folder + name + '.json')
    const file = contentValue(material, JSON.parse(source))
    expect(writeContent(material, file)).toBe(source)
    expect(stockMaterial(name)).toEqual(file)
    expect(material.schema.safeParse({ ...file, retro: { texture: 'absent' } }).success).toBe(false)
    expect(material.schema.safeParse({ ...file, physical: {} }).success).toBe(false)
    const common = new Float32Array([...file.linearColour!, file.metallic, file.roughness, file.normalStrength])
    for (const physical of [true, false]) expect(materialBinding(file, physical).values.slice(16, 22)).toEqual(common)
    const path = 'content/' + name + '.json'
    const assets = Object.keys(pictures).map((id) => ({
      kind: 'image',
      id,
      uid: firstUid('image', id),
      path: id + '.png',
    }))
    const manifest = {
      format: 2,
      id: 'game',
      name: 'Wall',
      size: [640, 360],
      languages: ['en'],
      start: 'menu',
      uid: firstUid('manifest', 'game'),
      assets,
      content: [{ path, id: name, kind: 'material3D', uid: JSON.parse(source).uid }],
    }
    const files = new Map([
      [path, JSON.parse(source)],
      ['automata.json', JSON.parse(writeContent(kindOf('manifest'), manifest))],
    ])
    expect(checkProject(files, projectKinds(sceneKinds))).toEqual([])
    for (const condition of ['pristine', 'weathered', 'worn'] as const) {
      const mesh = { ...calibrationSphere(origin, 1, name, 1), condition }
      const settings = { splatLod: retroDefaults.splatLod }
      const prepared = prepareMaterial3D(mesh, file, pictures)
      const bound = vintage(prepared)
      expect(bound.material).toMatchObject({
        colour: file.linearColour,
        roughness: file.roughness,
        metallic: file.metallic,
        bump: file.normalStrength,
      })
      expect(bound.uniforms![retroSceneOffset.metallic]).toBeCloseTo(file.metallic)
      expect(bound.vertices[15]).toBe(['pristine', 'weathered', 'worn'].indexOf(condition))
      if (file.maps.colour) {
        expect(prepared.maps?.image).toBe(pictures[file.maps.colour])
        expect(prepared.maps?.normal).toBe(pictures[file.maps.normal!])
        expect(prepared.maps?.roughnessMap).toBe(pictures[file.maps.roughness!])
      }
      const packed = physicalSurface(file, mesh, settings, pictures)
      const step = { pristine: 0, weathered: 0.09, worn: 0.2 }[condition]
      expect(packed.material).toMatchObject({
        albedo: bound.material.colour,
        metallic: file.metallic,
        roughness: Math.min(1, file.roughness + step),
        normalStrength: file.normalStrength + step,
      })
      expect(packed.data[mapRows.surface.w]).toBe(bound.material.wear)
      expect(packed.material).toEqual(surfaceData(mesh, settings).material)
      for (const key of ['image', 'normal', 'roughnessMap'] as const)
        expect(packed.mapped?.[key]).toBe(prepared.maps?.[key])
      if (overrides[name]) {
        const changed = contentValue(
          material,
          JSON.parse(text('packages/examples-3d/modern/presets/materials/' + name + '.json')),
        )
        const custom = physicalSurface(changed, mesh, { ...settings, materials: overrides }, pictures)
        expect(custom.material).toMatchObject(overrides[name])
        expect(custom.mapped?.image).toBe(packed.mapped?.image)
        expect(vintage(prepareMaterial3D(mesh, changed, pictures))).toEqual(bound)
      }
    }
  }
}, 30000)

test('Modern keeps every sun, the outdoor sun and the sky without ambient', () => {
  const cases = JSON.parse(readFileSync('tests/fixtures/a24-suns.json', 'utf8')) as {
    sun: Sun
    expected: ReturnType<typeof physicalSun>
  }[]
  expect(cases.slice(0, 5).map((row) => row.sun)).toEqual(Object.values(suns))
  for (const { sun, expected } of cases)
    expect(physicalSun({ ...sun, direction3D: sun.direction, type: 'sun', id: 'sun', colour: '#ffffff' })).toEqual(
      expected,
    )
})

test('Vintage packs exact sun, cone and seeded flicker at rest and in motion', () => {
  const linearColour = [1, 0.9, 0.71] as const
  const direction3D = { x: -1, y: 0.7, z: 0.3 }
  const common = { colour: '#ffe6b5', linearColour, direction3D }
  const sun = {
    ...common,
    id: 'sky',
    type: 'sun',
    lux: 41000,
    shadowRadius: 6,
    sunKey: 'night',
  } as const
  const spot = {
    ...common,
    id: 'lamp',
    type: 'spot',
    position3D: eye,
    lumens: 520,
    range: 5,
    cone: { inner: 0.92, outer: 0.62 },
    flicker: { amount: 0.21, speed: 1.4, seed: 0.36 },
  } as const
  for (const lessMotion of [true, false]) {
    const { settings, stageLights } = lookState({ stages, retro: { time: () => 2.75 }, build: lookNodes })
    settings.lessMotion = lessMotion
    stageLights([lightSchema.parse(sun), lightSchema.parse(spot)], [])
    expect(settings.sun).toEqual({
      direction3D,
      colour: linearColour,
      strength: 0.41,
      shadowRadius: 6,
      sunKey: 'night',
    })
    const packed = lighting3D(settings, origin)
    const gain = lessMotion ? 1 : 1 + 0.21 * Math.sin(2.75 * 1.4 * 2 * Math.PI + 0.36)
    const axis = 2.92 / Math.hypot(-1, 0.7, 0.3)
    expect(packed.slice(0, 12)).toEqual(
      new Float32Array([eye.x, eye.y, eye.z, 5, ...linearColour, 0.52 * gain, -axis, 0.7 * axis, 0.3 * axis, 0.62]),
    )
  }
  const pictures = {
    profile: [1, 0.75, 0],
    cookie: [
      [0, 1],
      [1, 0],
    ],
  }
  expect(lightSchema.parse({ ...spot, ...pictures })).toMatchObject(pictures)
  for (const invalid of [{ profile: [] }, { profile: [1.1] }, { cookie: [[1], []] }, { cookie: [[0], [0, 1]] }])
    expect(lightSchema.safeParse({ ...spot, ...invalid }).success).toBe(false)
  expect(lightSchema.safeParse({ ...spot, retro: { strength: 0.52, radius: 5 } }).success).toBe(false)
  expect(lightSchema.safeParse({ ...spot, cone: { inner: 1, outer: 1 } }).success).toBe(true)
  expect(lightSchema.safeParse({ ...spot, cone: { inner: 0.1, outer: 0.8 } }).success).toBe(false)
})

test('area and point lamps use range and flux', () => {
  const lamp = {
    id: 'lamp',
    colour: '#4080ff',
    position3D: origin,
    lumens: 250,
    range: 4,
    lamp: 'interior',
    shadow: true,
  }
  const area = lightSchema.parse({ ...lamp, type: 'area', direction3D: eye, size: { width: 1, height: 2 } })
  const point = lightSchema.parse({ ...lamp, type: 'point', linearColour: [0.25, 0.5, 1.1] })
  const { lamps } = lookLamps([area, point], [], {
    lighting: 'retro',
    limit: 4,
    focus: origin,
    time: 0,
    lessMotion: false,
  })
  expect(lamps).toMatchObject(
    [
      [64 / 255, 128 / 255, 1],
      [0.25, 0.5, 1.1],
    ].map((colour) => ({ id: 'lamp', position3D: origin, power: { retro: 0.25, physical: 250 }, range: 4, colour })),
  )
  expect(lightSchema.safeParse({ ...area, size: undefined }).success).toBe(false)
  expect(lightSchema.safeParse({ ...point, cookie: [[1]] }).success).toBe(false)
  expect(lightSchema.safeParse({ ...area, profile: [1] }).success).toBe(false)
  expect(lightSchema.safeParse({ ...point, cone: { inner: 1, outer: 0.4 } }).success).toBe(false)
})

test('shader names are scoped to the game and closest offers are reported', () => {
  const file = JSON.parse(text('docs/examples/ink.json'))
  const files = new Map([['content/ink.json', file]])
  const check = (names: string[]) => checkProject(files, projectKinds({ shader: shaderKind(names) }))
  expect(checkProject(files, projectKinds(coreKinds))[0]?.message).toContain('Unknown shader module "studio/ink"')
  expect(check(['studio/ink'])).toEqual([])
  expect(check(['studio/pink', 'studio/link', 'unrelated'])[0]?.message).toContain(
    'Closest names: "studio/pink", "studio/link".',
  )
  expect(shader.schema.safeParse({ ...file, fields: [{ ...file.fields[0], start: 5 }] }).success).toBe(false)
})
