// Everything the framework's Modern look draws that never moves: meshes, their materials and the river.
import type { BuiltScene, Material } from '@automataframework/3d'
import type { Water } from '@automataframework/3d/modern'
import { frameAt, canyonLength } from '../canyon.ts'
import { greenMeshes } from './green.ts'
import { paintPictures } from './pictures.ts'
import { rockMeshes } from './rock.ts'
import { skyMesh } from './sky.ts'

const material = (id: string, colour: string, rough: number, more: Partial<Material> = {}): Material => ({
  id,
  colour,
  roughness: rough,
  metallic: 0,
  emissive: '#000000',
  normalStrength: 1,
  opacity: 1,
  repeat: [1, 1],
  maps: {},
  ...more,
})
const mapped = (id: string) => ({
  colour: id + '-colour',
  normal: id + '-normal',
  roughness: id + '-roughness',
})
const materials = {
  strata: material('strata', '#ffffff', 1, { maps: mapped('strata') }),
  bank: material('bank', '#ffffff', 1, { maps: mapped('bank') }),
  country: material('country', '#ffffff', 0.95, {
    maps: { colour: 'country-colour', normal: 'country-normal' },
  }),
  'decal-leaf': material('decal-leaf', '#ffffff', 0.8, {
    maps: { colour: 'leaf-colour' },
  }),
  'decal-sky': material('decal-sky', '#ffffff', 1, {
    emissive: '#ffffff',
    emissiveStrength: 3.4,
    maps: { colour: 'sky-colour' },
  }),
  bark: material('bark', '#7d6650', 0.95),
  straw: material('straw', '#ffffff', 0.95, {
    maps: { colour: 'straw-colour', normal: 'straw-normal' },
  }),
}

const middle = Array.from({ length: canyonLength / 20 }, (_, index) => frameAt(index * 20))
const xs = middle.map(({ x }) => x)
const zs = middle.map(({ z }) => z)
/** The river is one flat sheet under everything. The banks rise out of it. */
export const water: Water = {
  bounds: [Math.min(...xs) - 90, Math.min(...zs) - 60, Math.max(...xs) + 90, Math.max(...zs) + 60],
  height: 0,
  flow: [0, -0.6],
  depth: 0.22,
}

export function buildWorld(size: 1024 | 2048): BuiltScene {
  return {
    meshes: [skyMesh(), ...rockMeshes(), ...greenMeshes()],
    surfaces: { materials, pictures: paintPictures(size) },
  }
}
