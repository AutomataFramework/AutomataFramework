import type { BuiltMesh, BuiltScene } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
import { type Finish, paintOf, paints } from './paint.ts'

export type Solid = { centre3D: Vector3D; size3D: Vector3D; layer: 'world' | 'props' }
type Head = { groups: { finish: Finish; count: number }[]; solids: Solid[]; lamps: [number, number, number][] }
export type Town = Pick<Head, 'solids' | 'lamps'> & { scene: BuiltScene }

/** How many tiles of each stock picture fit in a metre. */
const repeats: Record<string, [number, number]> = {
  stucco: [0.6875, 0.6875],
  brick: [0.568, 0.714],
  wood: [0.694, 0.526],
  canvas: [1.79, 1.79],
  tile: [0.694, 0.694],
  concrete: [0.714, 0.714],
  asphalt: [0.6875, 0.6875],
}
const maps = new Set([
  'asphalt',
  'brass',
  'brick',
  'canvas',
  'cobble',
  'concrete',
  'iron',
  'plaster',
  'shutter',
  'slate',
  'stone',
  'stucco',
  'tile',
  'wood',
])
const roughness: Record<string, number> = {
  iron: 0.6,
  steel: 0.42,
  chrome: 0.12,
  brass: 0.35,
  enamel: 0.24,
  rubber: 0.85,
  glow: 1,
  plaster: 0.78,
  shutter: 0.6,
  wood: 0.72,
}
const metal = new Set(['steel', 'chrome', 'brass'])

/** The stock files are not exported, so each tinted surface spells out its own. */
function materialFor(finish: Finish) {
  const paint = paintOf(finish)
  const { stock, colour, glow } = paint
  const mapped = maps.has(stock)
  const none = {}
  return {
    id: 'gull-' + finish,
    colour,
    roughness: paint.roughness ?? roughness[stock] ?? 0.9,
    metallic: metal.has(stock) ? 0.9 : 0,
    emissive: glow ? colour : '#000000',
    ...(glow && { emissiveStrength: glow }),
    normalStrength: { asphalt: 0.45, brick: 0.85, tile: 0.2, canvas: 0.2 }[stock as string] ?? 0.4,
    opacity: paint.opacity ?? 1,
    repeat: repeats[stock] ?? ([0.7, 0.7] as [number, number]),
    tintMask: mapped,
    maps: mapped ? { colour: stock + '-colour', normal: stock + '-normal', roughness: stock + '-roughness' } : none,
  }
}

export function readTown(bytes: ArrayBuffer): Town {
  const size = new DataView(bytes).getUint32(0, true)
  const { groups, solids, lamps }: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)))
  let offset = 4 + size
  const meshes: BuiltMesh[] = groups.map(({ finish, count }, group) => {
    const numbers = new Float32Array(bytes, offset, count * 5)
    offset += count * 20
    const small = new Int8Array(bytes, offset, count * 10)
    offset += Math.ceil((count * 10) / 4) * 4
    const mesh: BuiltMesh = {
      material: 'gull-' + finish,
      condition: 'pristine',
      owner: group + 1,
      positions: new Float32Array(count * 3),
      normals: new Float32Array(count * 3),
      tangents: new Float32Array(count * 3),
      uv: new Float32Array(count * 2),
      lightmapUV: new Float32Array(count * 2),
      sky: new Uint8Array(count),
      bentNormals: new Int8Array(count * 2),
    }
    for (let index = 0; index < count; index += 1) {
      mesh.positions.set(numbers.subarray(index * 5, index * 5 + 3), index * 3)
      mesh.uv.set(numbers.subarray(index * 5 + 3, index * 5 + 5), index * 2)
      for (let axis = 0; axis < 3; axis += 1) {
        mesh.normals[index * 3 + axis] = small[index * 10 + axis]! / 127
        mesh.tangents[index * 3 + axis] = small[index * 10 + 3 + axis]! / 127
      }
      mesh.sky[index] = small[index * 10 + 6]! + 128
      mesh.lightmapUV.set([(small[index * 10 + 9]! / 127) * 0.98 + 0.01, 0.5], index * 2)
      mesh.bentNormals.set(small.subarray(index * 10 + 7, index * 10 + 9), index * 2)
    }
    return mesh
  })
  // A scene loads a stock picture only for a surface that keeps its stock name, so one speck of each goes underground.
  for (const stock of new Set(Object.values(paints).map((paint) => paint.stock)))
    if (maps.has(stock)) meshes.push(speck(stock, 5000 + meshes.length))
  const materials = Object.fromEntries(groups.map(({ finish }) => ['gull-' + finish, materialFor(finish)]))
  return { solids, lamps, scene: { meshes, surfaces: { materials: materials as never, pictures: {} } } }
}

function speck(material: string, owner: number): BuiltMesh {
  return {
    material,
    owner,
    positions: Float32Array.of(0, -9, 0, 0.01, -9, 0, 0, -9, -0.01),
    normals: Float32Array.of(0, 1, 0, 0, 1, 0, 0, 1, 0),
    tangents: Float32Array.of(1, 0, 0, 1, 0, 0, 1, 0, 0),
    uv: new Float32Array(6),
    lightmapUV: new Float32Array(6),
    sky: new Uint8Array(3),
    bentNormals: new Int8Array(6),
  }
}
