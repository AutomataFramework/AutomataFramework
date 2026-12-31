// Everything the framework's Modern look draws that never moves: meshes, their materials, and the sea.
import type { BuiltMesh, BuiltScene, Material } from '@automataframework/3d'
import type { ModernLookOptions } from '@automataframework/3d/modern'
import { courseEnd, place3D } from '../course.ts'
import { seaHeight } from './ground.ts'
import { islands } from './islands.ts'
import { chunk, hills, landMeshes } from './land.ts'
import { join, sheet } from './mesh.ts'
import { paintPictures } from './pictures.ts'
import { propGroups } from './props.ts'
import { roadMeshes } from './roads.ts'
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
const painted = [
  'clay',
  'frieze',
  'aqua',
  'flags',
  'lawn',
  'fields',
  'jar-blue',
  'jar-milk',
  'jar-green',
  'lime',
  'pantile',
  'sea',
]
const cutOut = ['olive', 'cypress', 'bush', 'tuft', 'bloom', 'fringe']
const plain = [
  material('ashlar', '#ffffff', 1, { maps: { colour: 'ashlar-colour' } }),
  material('gilt', '#fff0b8', 0.3),
  material('bark', '#8a7560', 0.95),
  material('shade', '#2c2430', 0.95),
  ...[0, 1, 2].map((step) => material('isle-' + step, '#ffffff', 1, { maps: { colour: `isle-${step}-colour` } })),
  material('decal-sky', '#ffffff', 1, { emissive: '#ffffff', emissiveStrength: 3.4, maps: { colour: 'sky-colour' } }),
]
const materials = Object.fromEntries(
  [
    ...painted.map((id) =>
      material(id, '#ffffff', 1, {
        maps: { colour: id + '-colour', normal: id + '-normal', roughness: id + '-roughness' },
      }),
    ),
    ...cutOut.map((id) => material('decal-' + id, '#ffffff', 0.85, { maps: { colour: id + '-colour' } })),
    ...plain,
  ].map((one) => [one.id, one]),
)

/**
 * Light from neighbours, read by how much sunlit ground each corner sees. Without it, an unbaked Modern scene gets the
 * same strong grey fill everywhere and shade disappears.
 */
function bounce() {
  const width = 64
  const bytes = new Uint8Array(width * 4)
  for (let index = 0; index < width; index++) {
    const share = index / (width - 1)
    bytes.set([20 + share * 150, 24 + share * 140, 40 + share * 120, 40], index * 4)
  }
  return { width, height: 1, bytes }
}
const [start, end] = [place3D(-900, 0, 0), place3D(courseEnd + 900, 0, 0)]
/** The sea is painted, because the look's own water is ripples a metre long: from this high they turn into noise. */
const sea = () =>
  sheet('sea', 24, 24, (column, row) => {
    const [x, z] = [
      start.x - 2400 + ((end.x - start.x + 4800) * column) / 24,
      Math.max(start.z, end.z) + 500 - (row / 24) * 5400,
    ]
    return { at: { x, y: seaHeight, z }, u: x / 700, v: z / 420, sky: 1, normal: { x: 0, y: 1, z: 0 } }
  })

export type World = ModernLookOptions & { scene: BuiltScene }
/** One mesh for each material, because the look's work on the processor grows with the number of meshes. */
function gather(meshes: readonly BuiltMesh[]) {
  const sorted = new Map<string, BuiltMesh[]>()
  for (const mesh of meshes) sorted.set(mesh.material!, [...(sorted.get(mesh.material!) ?? []), mesh])
  return [...sorted.values()].map(join)
}
/** Surfaces with few triangles are one mesh for the whole course. The rest are cut into stretches. */
const heavy = new Set(['clay', 'lawn', 'decal-cypress', 'decal-olive', 'decal-bush', 'flags'])
export function buildWorld(sharp: boolean): World {
  const props = propGroups()
  const meshes: BuiltMesh[] = [skyMesh(), sea(), ...gather(islands())]
  const light: BuiltMesh[] = []
  for (let from = -320; from < courseEnd + 260; from += chunk) {
    const to = from + chunk
    const all = [
      ...landMeshes(from, to),
      ...roadMeshes(from, to),
      ...props.filter(({ x }) => x >= from && x < to).flatMap((group) => group.meshes),
    ]
    meshes.push(...gather(all.filter((mesh) => heavy.has(mesh.material!))))
    light.push(...all.filter((mesh) => !heavy.has(mesh.material!)))
  }
  for (let from = -400; from < courseEnd + 400; from += chunk)
    light.push(...hills(from, Math.min(from + chunk, courseEnd + 400)))
  meshes.push(...gather(light))
  return { scene: { meshes, surfaces: { materials, pictures: paintPictures(sharp) } }, lightmap: bounce() }
}
