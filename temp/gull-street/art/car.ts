// Packs the cars. Shapes for the game's own shader go into one list of points; the shadow hulls are model files.
import { bounds, packGlb } from '@automataframework/3d/bake'
import { lightOcclusion } from '@automataframework/world-builder'
import { carSurfaces, patchPoints } from '../src/car-surfaces.ts'
import { coupe, coupeShade, sedan, sedanShade, wheel } from './car/body.ts'
import { sheet } from './town/sheet.ts'

const rays = Array.from({ length: 40 }, (_, index) => {
  const up = 1 - (index + 0.5) / 20
  const flat = Math.sqrt(1 - up * up),
    turn = index * 2.399963
  return { x: Math.cos(turn) * flat, y: up, z: Math.sin(turn) * flat }
})

function model(build: () => void, options: { onSide?: boolean; plain?: boolean } = {}) {
  const town = sheet.parts
  sheet.parts = new Map()
  build()
  const parts = [...sheet.parts]
  sheet.parts = town
  const positions: number[] = [],
    normals: number[] = [],
    kinds: number[] = []
  // A wheel is turned on a lathe standing up, then laid over so its axle runs along x.
  const lay = ([x, y, z]: readonly number[]) => (options.onSide ? [y!, -x!, z!] : [x!, y!, z!])
  for (const [finish, part] of parts) {
    const kind = carSurfaces.indexOf(finish as never)
    if (kind < 0) throw Error('The car has no surface for ' + finish + '.')
    for (let index = 0; index < part.positions.length; index += 3) {
      positions.push(...lay(part.positions.slice(index, index + 3)))
      normals.push(...lay(part.normals.slice(index, index + 3)))
      kinds.push(kind)
    }
  }
  const place = Float32Array.from(positions),
    normal = Float32Array.from(normals)
  const colour = new Float32Array(place.length).fill(1)
  if (!options.plain) {
    const cast = lightOcclusion({
      meshes: [
        {
          positions: place,
          normals: normal,
          tangents: normal,
          uv: place,
          lightmapUV: place,
          sky: new Uint8Array(),
          bentNormals: new Int8Array(),
          owner: 1,
        },
      ],
    })
    const seen = new Map<string, number>()
    for (let index = 0; index < place.length; index += 3) {
      const at = place.subarray(index, index + 3),
        out = normal.subarray(index, index + 3)
      const key = [...at, ...out].map((value) => Math.round(value * 100)).join()
      let open = seen.get(key)
      if (open === undefined) {
        let sum = 0,
          total = 0
        const from = { x: at[0]! + out[0]! * 0.012, y: at[1]! + out[1]! * 0.012, z: at[2]! + out[2]! * 0.012 }
        for (const ray of rays) {
          const facing = ray.x * out[0]! + ray.y * out[1]! + ray.z * out[2]!
          if (facing <= 0) continue
          total += facing
          if (!cast.shadow!(from, ray, 3)) sum += facing
        }
        seen.set(key, (open = total ? sum / total : 1))
      }
      colour.set([kinds[index / 3]! / 16, open, 0], index)
    }
  }
  return { place, normal, colour }
}
function glb(name: string, views: readonly Float32Array[]) {
  const binary = Buffer.concat(views.map((view) => new Uint8Array(view.buffer)))
  const count = views[0]!.length / 3
  return packGlb(
    {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name, mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 } }] }],
      accessors: views.map((view, bufferView) => ({
        bufferView,
        componentType: 5126,
        count,
        type: 'VEC3',
        ...(bufferView === 0 && bounds(view)),
      })),
      bufferViews: views.map((view, index) => ({
        buffer: 0,
        byteOffset: index * view.byteLength,
        byteLength: view.byteLength,
      })),
      buffers: [{ byteLength: binary.length }],
    },
    new Uint8Array(binary),
  )
}
const plain = (name: string, build: () => void) => {
  const { place, normal } = model(build, { plain: true })
  return glb(name, [place, normal])
}
/** Each part is padded to whole patches, with eight numbers a point: place, surface, direction, openness. */
function points() {
  const parts = [model(coupe), model(sedan), model(wheel, { onSide: true })]
  const patches = parts.map(({ place }) => Math.ceil(place.length / 3 / patchPoints))
  const list = new Float32Array(patches.reduce((sum, count) => sum + count, 0) * patchPoints * 8)
  let first = 0
  for (const [part, { place, normal, colour }] of parts.entries()) {
    for (let index = 0; index < place.length / 3; index += 1)
      list.set(
        [
          ...place.subarray(index * 3, index * 3 + 3),
          colour[index * 3]! * 16,
          ...normal.subarray(index * 3, index * 3 + 3),
          colour[index * 3 + 1]!,
        ],
        (first + index) * 8,
      )
    first += patches[part]! * patchPoints
  }
  return Buffer.concat([new Uint8Array(Uint32Array.from([...patches, 0]).buffer), new Uint8Array(list.buffer)])
}
/** A stand-in whose points only know their own number. The shader looks up where they really are. */
function patch() {
  const place = new Float32Array(patchPoints * 3)
  for (let index = 0; index < patchPoints; index += 1)
    place.set([index, index % 3 === 1 ? 1 : 0, index % 3 === 2 ? 1 : 0], index * 3)
  return glb('car-patch', [place, new Float32Array(patchPoints * 3).map((_, index) => Number(index % 3 === 1))])
}
export const makeCars = () => ({
  'cars.bin': points(),
  'car-patch.glb': patch(),
  'coupe-shade.glb': plain('coupe-shade', coupeShade),
  'sedan-shade.glb': plain('sedan-shade', sedanShade),
})
