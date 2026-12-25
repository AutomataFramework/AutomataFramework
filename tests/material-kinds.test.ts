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
import { material3D, lightSchema3D, sceneKinds3D } from '@automataframework/3d/scene'
import { registrationOf } from '../packages/core/src/content-set/registry.ts'
import { kindOf, text } from './lib/content-files.ts'
import { contentKinds } from './lib/content-kinds.ts'
import { surfaceMaterials3D } from '../packages/3d/src/built-scene/material.ts'
import { calibrationSphere3D } from '../packages/3d/src/modern/look/sphere.ts'
import { packScene3D } from '../packages/3d/src/modern/pbr/vertices.ts'
import { physicalSurface } from '../packages/3d/src/modern/materials/file.ts'
import { modernMaterials3D, surfaceData3D } from '../packages/3d/src/modern/materials/settings.ts'
import { passes3D, prepareSurface3D, prepareMaterial3D } from '../packages/3d/src/vintage/figures/order.ts'
import { vintageDefaults3D } from '../packages/3d/src/vintage/settings/settings.ts'
import { vintageLights } from '../packages/3d/src/vintage/settings/lights.ts'
import { lighting3D } from '../packages/3d/src/vintage/light/sun.ts'
import { physicalSun } from '../packages/3d/src/materials/light.ts'
import { suns } from '../packages/3d/tests/modern/presets.ts'
import { type Sun3D } from '../packages/3d/src/modern/sky/sky.ts'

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
function vintage(surface: ReturnType<typeof prepareSurface3D>) {
  const draw = passes3D([surface], vintageDefaults3D)
  const program = { pass: 'mesh', vertex: '', fragment: '', wgsl: '' } as const
  const frame = { projection: new Float32Array(16), solid: { program, background: [], draws: [] }, faded: [] }
  const blocks: Float32Array[] = []
  const capture = ({ data }: { data: Float32Array }) => blocks.push(data)
  draw(frame, { position3D: eye, target3D: origin }, 64, 64, capture).finish(capture)
  expect(blocks).toHaveLength(1)
  return { vertices: surface.vertices, material: surface.material, uniforms: blocks[0] }
}

test('all 22 materials pack the same vertices and uniforms for both looks and every wear level', () => {
  const folder = 'packages/3d/presets/materials/'
  const names = Object.keys(surfaceMaterials3D)
  expect(names).toHaveLength(22)
  expect(names.filter((name) => !Object.hasOwn(modernMaterials3D, name))).toHaveLength(12)
  expect(readdirSync(folder).toSorted()).toEqual(names.map((name) => name + '.json').toSorted())
  const overrides = JSON.parse(text('packages/examples-3d/modern/public/content/materials.json'))
  for (const name of names) {
    const source = text(folder + name + '.json')
    const file = contentValue(material3D, JSON.parse(source))
    expect(writeContent(material3D, file)).toBe(source)
    expect(file.retro?.texture).toBe(name)
    expect(material3D.schema.safeParse({ ...file, retro: { texture: 'absent' } }).success).toBe(false)
    expect(
      checkProject(new Map([['content/' + name + '.json', JSON.parse(source)]]), projectKinds(sceneKinds3D)),
    ).toEqual([])
    for (const condition of ['pristine', 'weathered', 'worn'] as const) {
      const mesh = { ...calibrationSphere3D(origin, 1, name, 1), condition }
      const settings = { splatLod: vintageDefaults3D.splatLod }
      expect(vintage(prepareMaterial3D(mesh, file)), name).toEqual(vintage(prepareSurface3D(mesh)))
      const vertices = packScene3D(mesh)
      expect(physicalSurface(file, mesh), name).toEqual({ vertices, ...surfaceData3D(mesh, settings) })
      if (overrides[name]) {
        const changed = contentValue(
          material3D,
          JSON.parse(text('packages/examples-3d/modern/presets/materials/' + name + '.json')),
        )
        expect(physicalSurface(changed, mesh)).toEqual({
          vertices,
          ...surfaceData3D(mesh, { ...settings, materials: overrides }),
        })
        expect(vintage(prepareMaterial3D(mesh, changed))).toEqual(vintage(prepareSurface3D(mesh)))
      }
    }
  }
}, 30000)

test('Modern keeps every sun, the outdoor sun and the sky without ambient', () => {
  const cases = JSON.parse(readFileSync('tests/fixtures/a24-suns.json', 'utf8')) as {
    sun: Sun3D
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
    lux: 53000,
    retro: { strength: 0.41 },
    shadowRadius: 6,
    sunKey: 'night',
  } as const
  const spot = {
    ...common,
    id: 'lamp',
    type: 'spot',
    position3D: eye,
    lumens: 350,
    range: 3,
    retro: { strength: 0.52, radius: 5 },
    cone: { inner: 0.92, outer: 0.62 },
    flicker: { amount: 0.21, speed: 1.4, seed: 0.36 },
  } as const
  const lights = vintageLights([lightSchema3D.parse(sun), lightSchema3D.parse(spot)], 'day')
  const before = {
    sun: { direction3D, colour: linearColour, strength: 0.41, shadowRadius: 6, sunKey: 'night' },
    pointLights: [
      {
        id: 'lamp',
        position3D: eye,
        colour: linearColour,
        strength: 0.52,
        radius: 5,
        cone: { direction3D, innerCos: 0.92, outerCos: 0.62 },
        flicker: { amplitude: 0.21, rate: 1.4, seed: 0.36 },
      },
    ],
  }
  expect(lights).toEqual(before)
  for (const lessMotion of [true, false])
    expect(lighting3D({ ...vintageDefaults3D, ...lights, lessMotion }, origin, 2.75)).toEqual(
      lighting3D({ ...vintageDefaults3D, ...before, lessMotion }, origin, 2.75),
    )
  expect(lightSchema3D.safeParse({ ...spot, retro: { strength: 1 } }).success).toBe(false)
  expect(lightSchema3D.safeParse({ ...sun, retro: spot.retro }).success).toBe(false)
  expect(lightSchema3D.safeParse({ ...spot, cone: { inner: 1, outer: 1 } }).success).toBe(true)
  expect(lightSchema3D.safeParse({ ...spot, cone: { inner: 0.1, outer: 0.8 } }).success).toBe(false)
})

test('area and point lamps use range and flux unless a preset supplies Vintage units', () => {
  const lamp = {
    id: 'lamp',
    colour: '#4080ff',
    position3D: origin,
    lumens: 250,
    range: 4,
    lamp: 'interior',
    shadow: true,
  }
  const area = lightSchema3D.parse({ ...lamp, type: 'area', direction3D: eye, size: { width: 1, height: 2 } })
  const point = lightSchema3D.parse({ ...lamp, type: 'point', linearColour: [0.25, 0.5, 1.1] })
  expect(vintageLights([area, point], 'dusk').pointLights).toEqual([
    { id: 'lamp', position3D: origin, strength: 0.25, radius: 4, colour: [64 / 255, 128 / 255, 1] },
    { id: 'lamp', position3D: origin, strength: 0.25, radius: 4, colour: [0.25, 0.5, 1.1] },
  ])
  expect(lightSchema3D.safeParse({ ...area, size: undefined }).success).toBe(false)
  expect(lightSchema3D.safeParse({ ...point, cone: { inner: 1, outer: 0.4 } }).success).toBe(false)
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
