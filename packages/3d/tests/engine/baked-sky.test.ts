import { expect, test } from 'bun:test'
import example from '../../../../docs/examples/sectors3D.json' with { type: 'json' }
import { buildSurfaces, compileSectors, type SectorsPlan } from '../../../world-builder/src/index.ts'
import { readBuiltScene } from '../../src/built-scene/read.ts'
import { bakedSkyColours, bakedSkySource, usesBakedSky } from '../../src/render-graph/surfaces/baked-sky.ts'
import { atmospherePresets } from '../../src/look/appearance-settings.ts'
import { blendAtmosphere } from '../../src/appearance/weather.ts'
import { slab3D } from '../vintage/hall.ts'

test('a real open sky and a missing bake have different lighting despite equal vertex bytes', () => {
  const mesh = slab3D(0, 0, 0, 1, 1, 1, 'stone', 1)
  expect(bakedSkySource(mesh, false)).toBe(false)
  const manual = bakedSkySource(mesh, true)
  expect(usesBakedSky(manual, false)).toBe(true)
  expect(usesBakedSky(manual, true)).toBe(false)
  const plan = compileSectors(structuredClone(example) as SectorsPlan)
  if (!plan.ok) throw Error(JSON.stringify(plan.problems))
  const { shell } = buildSurfaces(plan.value)
  const { meshes } = readBuiltScene(shell)
  const count = meshes.reduce((total, part) => total + part.sky.length, 0)
  const sky = new Uint8Array(count).fill(255)
  const bentNormals = new Int8Array(count * 2).map((_, index) => (index % 2 ? 127 : 0))
  const lit = readBuiltScene(shell, { light: { sky, bentNormals } }).meshes[0]!
  expect(lit.sky).toEqual(meshes[0]!.sky)
  expect(lit.bentNormals).toEqual(meshes[0]!.bentNormals)
  expect(bakedSkySource(meshes[0]!, true)).toBe(false)
  expect(usesBakedSky(bakedSkySource(lit, false), false)).toBe(true)
  expect(usesBakedSky(bakedSkySource(lit, true), true)).toBe(true)
  const closed = readBuiltScene(shell, { light: { sky: new Uint8Array(count), bentNormals } })
  expect(bakedSkySource(closed.meshes[0]!, true)).toBe(false)
  expect(bakedSkySource({ ...lit, probePivot3D: 'vertices' }, true)).toBe(false)
})

test('a cached sky binding reads the live zenith, horizon and ground after a blend', () => {
  const sky = bakedSkyColours()
  const surface: Parameters<typeof sky.bind>[0] = { features: [], inputs: {} }
  sky.bind(surface, 'atlas', true)
  expect(surface.features).toEqual([])
  expect(surface.inputs.bakedSky).toBeUndefined()
  sky.bind(surface, 'field', true)
  expect(surface.features).toEqual(['BAKED_SKY'])
  const binding = surface.inputs.bakedSky
  if (!(binding instanceof Float32Array)) throw Error('Missing baked sky colours')
  const from = atmospherePresets['vintage-day']!
  const to = atmospherePresets['vintage-night']!
  sky.update(from)
  const original = binding.slice()
  const middle = blendAtmosphere(from, to, 0.5)
  sky.update(middle)
  expect(binding).not.toEqual(original)
  expect(binding).toEqual(new Float32Array([...middle.sky.top, 0, ...middle.sky.horizon, 0, ...middle.sky.ground, 0]))
  sky.update(from)
  expect(binding).toEqual(original)
})
