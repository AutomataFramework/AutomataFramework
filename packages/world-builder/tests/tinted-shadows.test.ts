import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readRgba } from '@automataframework/3d/bake'
import { irradianceAt, material, readBuiltScene, readLightField } from '@automataframework/3d/scene'
import { contentValue } from '@automataframework/core'
import { bake } from '../../../scripts/characterization/bakes.ts'
import {
  coarseBakeProfile,
  galleryProfile,
  prepareCrate,
  prepareGallery,
} from '../../../scripts/environment-examples.ts'
import { bakeOcclusion } from '../src/light/occlusion.ts'
import { filters } from '../src/light/tint/tint.ts'
import {
  bakeLight,
  buildEnvironment,
  buildSurfaces,
  buildWorld,
  compileSectors,
  lightHash,
  sectorsSchema,
} from '../src/index.ts'
import pane from '../../examples-3d/tinted-glass/public/content/glass.json' with { type: 'json' }
import gallery from '../../examples-3d/tinted-glass/public/content/gallery.json' with { type: 'json' }

const root = resolve(import.meta.dirname, '../../..')
function project(directory: string, name: string) {
  const source = name === 'starter-3d' ? 'create-automata/template-3d' : 'examples-3d/' + name
  const cwd = join(directory, name)
  cpSync(join(root, 'packages', source, 'public'), join(cwd, 'public'), {
    recursive: true,
    filter: (path) => !path.endsWith('built'),
  })
  return cwd
}

function windowPane() {
  const plan = compileSectors(sectorsSchema.parse(gallery))
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  return readBuiltScene(buildSurfaces(plan.value).shell).meshes.find(
    (mesh) => mesh.material === 'glass' && mesh.normals[2] === 1,
  )!
}

test('stacked panes multiply their filters once each and stop at the lamp', () => {
  const first = windowPane()
  const second = {
    ...first,
    material: 'amber',
    positions: first.positions.map((value, index) => (index % 3 === 2 ? value - 1 : value)),
  }
  const glass = contentValue(material, pane)
  const palette = filters({
    glass: { ...glass, opacity: 0.5, linearColour: [1, 0.5, 0.25] },
    amber: { ...glass, opacity: 0.25, linearColour: [1, 0.75, 0.5] },
  })
  const { transmit } = bakeOcclusion({ meshes: [first, second] }, [], undefined, palette)
  const origin = { x: 3, y: 2, z: 1 }
  const ray = { x: 0, y: 0, z: -1 }
  expect(transmit!(origin, ray, 2, [1, 1, 1], true)).toEqual([0.5, 0.25, 0.125])
  expect(transmit!(origin, ray, Infinity, [1, 1, 1], true)).toEqual([0.375, 0.140625, 0.046875])
})

test('stock glass without glass.json transmits its default finish once at grazing incidence', () => {
  const { transmit } = bakeOcclusion({ meshes: [windowPane()] }, [], undefined, filters())
  const origin = { x: 1.1, y: 2, z: -0.11999 }
  const ray = { x: Math.sqrt(1 - 1e-10), y: 0, z: -1e-5 }
  expect(transmit!(origin, ray, 3, [1, 1, 1], true)).toEqual([0.39 * 0.78, 0.61 * 0.78, 0.7 * 0.78])
})

test('ordinary lamps tint probes and bounced light through glass unless directSurfaceOnly is set', () => {
  const plan = compileSectors(sectorsSchema.parse(gallery))
  if (!plan.ok) throw Error(plan.problems[0]!.message)
  const input = {
    world: buildWorld(plan.value),
    shell: buildSurfaces(plan.value).shell,
    materials: { glass: contentValue(material, pane) },
  }
  const { position3D, colour } = galleryProfile.lamps[0]!
  const ordinary = { ...galleryProfile, lamps: [{ position3D, colour }] }
  expect(lightHash(input, ordinary)).not.toEqual(lightHash(input, galleryProfile))

  const field = readLightField(bakeLight(input, ordinary))
  const indirect = { ...field, coefficients: field.indirectCoefficients! }
  const windowProbe = field.positions3D.find((point) => point.z < 0)!
  const roomProbe = { x: 1.5, y: 2, z: 2 }
  for (const [red, green, blue] of [
    irradianceAt(field, windowProbe, { x: 0, y: 1, z: 0 }),
    irradianceAt(indirect, roomProbe, { x: 0, y: -1, z: 0 }),
  ]) {
    expect(red!).toBeGreaterThan(0)
    expect(red!).toBeGreaterThan(20 * Math.max(green!, blue!))
  }
})

test('absent means equal bytes and stamps for all existing example environments', () => {
  const directory = mkdtempSync(join(tmpdir(), 'unchanged-bakes-'))
  try {
    const baseline = (name: string) =>
      JSON.parse(readFileSync(join(root, 'tests/characterization/' + name + '.snap'), 'utf8'))
    const digests = baseline('digests')
    const stamps = baseline('stamps')
    const files = Object.keys(digests)
    const lights = files.filter((path) => path.endsWith('/light.bin') && !path.startsWith('tinted-glass/'))
    expect(lights.length).toBeGreaterThanOrEqual(13)
    for (const path of lights) {
      const [name, built, plan] = path.split('/')
      const cwd = join(directory, name!)
      if (name === 'props') prepareCrate(cwd)
      else expect(buildEnvironment(project(directory, name!), undefined, coarseBakeProfile).ok, name).toBe(true)
      const prefix = [name, built, plan, ''].join('/')
      const folder = join(cwd, 'public', built!, plan!)
      const actual = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) =>
          join(entry.parentPath, entry.name)
            .slice(folder.length + 1)
            .replaceAll('\\', '/'),
        )
      expect(actual.toSorted()).toEqual(
        files
          .filter((key) => key.startsWith(prefix))
          .map((key) => key.slice(prefix.length))
          .toSorted(),
      )
      for (const file of actual) {
        const key = prefix + file
        expect(bake(key, readFileSync(join(folder, file))), key).toEqual({
          digest: digests[key],
          stamps: stamps[key] ?? {},
        })
      }
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 120000)

test('Node and Bun bake identical gallery bytes and only the enabled pane lights the white floor red', () => {
  const directory = mkdtempSync(join(tmpdir(), 'glass-bakes-'))
  try {
    const source = project(directory, 'tinted-glass')
    const built = join(source, 'public/built/gallery')
    const file = (name: string) => readFileSync(join(built, name))
    prepareGallery(source)
    const bytes = file('light.bin')
    const opaque = file('opaque.bin')
    const shell = file('shell.glb')
    const anatomy = file('anatomy.glb')
    rmSync(built, { recursive: true })
    execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `
      import { prepareGallery } from './scripts/environment-examples.ts'
      prepareGallery(process.argv[1])
    `,
        source,
      ],
      { cwd: root },
    )
    expect(file('light.bin').equals(bytes)).toBe(true)
    expect(file('opaque.bin').equals(opaque)).toBe(true)
    const disabled = compileSectors(
      sectorsSchema.parse({ ...gallery, bake: { ...gallery.bake, tintedShadows: false } }),
    )
    if (!disabled.ok) throw Error(disabled.problems[0]!.message)
    const world = buildWorld(disabled.value)
    const off = bakeLight({ world, shell, anatomy }, galleryProfile)
    expect(off).toEqual(new Uint8Array(opaque))
    const { meshes } = readBuiltScene(shell)
    const floor = meshes.find((mesh) => mesh.owner === world.owners['room-floor'])!
    const field = readLightField(bytes)
    // Only the room floor should gain light. The wooden frame samples probes instead of a chart.
    const unlit = readLightField(opaque)
    expect(field.coefficients).toEqual(unlit.coefficients)
    expect(field.indirectCoefficients).toEqual(unlit.indirectCoefficients)
    const room = readRgba(field.lightmaps![floor.lightmapRegion!]!)
    for (const mesh of meshes) {
      if (mesh === floor) continue
      const u = mesh.lightmapUV.filter((_, index) => index % 2 === 0)
      const v = mesh.lightmapUV.filter((_, index) => index % 2 === 1)
      const left = Math.floor(Math.min(...u) * 2048)
      const right = Math.ceil(Math.max(...u) * 2048)
      const bottom = Math.ceil(Math.max(...v) * 2048)
      let brightest = 0
      for (let y = Math.floor(Math.min(...v) * 2048); y < bottom; y++)
        for (let x = left; x < right; x++) brightest = Math.max(brightest, room.pixels[4 * (y * room.width + x)]!)
      expect(brightest, mesh.material).toBe(0)
    }
    expect(floor.material).toBe('enamel')
    function sample(data: Uint8Array) {
      const atlas = readRgba(readLightField(data).lightmaps![floor.lightmapRegion!]!)
      const values = [0, 0, 0]
      let count = 0
      for (let index = 0; index < floor.sky.length; index++) {
        const x = floor.positions[index * 3]!,
          z = floor.positions[index * 3 + 2]!
        if (x < 2 || x > 4 || z < 1 || z > 2) continue
        const u = Math.floor(floor.lightmapUV[2 * index]! * 2048)
        const v = Math.floor(floor.lightmapUV[2 * index + 1]! * 2048)
        const offset = 4 * (v * atlas.width + u)
        for (let channel = 0; channel < 3; channel++)
          values[channel]! += (8 * atlas.pixels[offset + channel]! * atlas.pixels[offset + 3]!) / (255 * 255)
        count++
      }
      expect(count).toBeGreaterThan(30)
      return values.map((value) => value / count)
    }
    const [red, green, blue] = sample(bytes)
    expect(red!).toBeGreaterThan(1)
    expect(red!).toBeGreaterThan(20 * Math.max(green!, blue!))
    expect(sample(opaque)).toEqual([0, 0, 0])
    expect(sample(off)).toEqual([0, 0, 0])

    const enabled = compileSectors(sectorsSchema.parse(gallery))
    if (!enabled.ok) throw Error(enabled.problems[0]!.message)
    const glass = contentValue(material, pane)
    const input = { world: buildWorld(enabled.value), shell, anatomy, materials: { glass } }
    const clear = { glass: { ...glass, colour: '#ffffff' } }
    expect(lightHash(input)).not.toEqual(lightHash({ ...input, materials: clear }))
    expect(lightHash({ world, shell })).toEqual(lightHash({ world, shell, materials: clear }))
    const sunlight = {
      ...coarseBakeProfile,
      sunKeys: [{ name: 'day', direction: { x: 0, y: 1, z: -1 }, colour: [100, 100, 100], sky: [0, 0, 0] }],
    } satisfies Parameters<typeof bakeLight>[1]
    const [sunRed, sunGreen, sunBlue] = sample(bakeLight(input, sunlight))
    expect(sunRed!).toBeGreaterThan(20 * Math.max(sunGreen!, sunBlue!))
    const wall = new Float32Array([-10, -10, -1, 18, -10, -1, 3, 16, -1])
    expect(sample(bakeLight({ ...input, assets: [wall] }, sunlight))).toEqual([0, 0, 0])
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)
