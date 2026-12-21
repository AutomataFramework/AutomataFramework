import type { Garment3D } from '../outfit-schema/schema.ts'
import { fitGarment3D, type BodyMesh, type surface } from '../garment-fit/garment-fit.ts'
import { stitchGarment3D } from '../garment-seams/seams.ts'
import { drapeGarment3D } from '../garment-drape/drape.ts'
import { bindCloth3D } from '../cloth-bind/cloth-bind.ts'

export function buildOutfit3D(body: BodyMesh, outfit: Garment3D[]) {
  const layers = outfit.map((garment) => {
    const grid = fitGarment3D(body, garment)
    const stitched = stitchGarment3D(grid, garment.seams)
    const draped = drapeGarment3D(body, stitched)
    // UV cuts need separate attribute tuples. Both sides use the same welded position and normal.
    const expand = (values: ArrayLike<number>, width: number) =>
      Array.from(
        { length: grid.ease.length * width },
        (_, i) => values[draped.remap[Math.floor(i / width)]! * width + (i % width)]!,
      )
    const pinned = new Set(draped.pins)
    return {
      positions: new Float32Array(expand(draped.positions, 3)),
      normals: new Float32Array(expand(draped.normals, 3)),
      weights: expand(draped.weights, 4),
      joints: expand(draped.joints, 4),
      coordinates: grid.coordinates,
      indices: grid.indices,
      pins: draped.remap.flatMap((index, i) => (pinned.has(index) ? [i] : [])),
    }
  })
  let offset = 0
  const pins = layers.flatMap((layer) => {
    const start = offset
    offset += layer.positions.length / 3
    return layer.pins.map((i) => i + start)
  })
  return {
    layers,
    pins,
    positions: new Float32Array(layers.flatMap((layer) => Array.from(layer.positions))),
    joints: layers.flatMap((layer) => layer.joints),
    weights: layers.flatMap((layer) => layer.weights),
  }
}
export function outfitLayers3D(
  body: BodyMesh,
  garment: ReturnType<typeof buildOutfit3D>,
  hair: ReturnType<typeof surface>,
  outfit: Garment3D[],
  coordinates: { body: number[]; garment: number[]; hair: number[] },
) {
  const cloth = bindCloth3D(garment, hair)
  let mask = 1 | (1 << 31),
    start = 0,
    triangles = body.indices.length / 3
  const covered: number[] = []
  const layers = garment.layers.map((mesh, index) => {
    const layer = index + 1
    const { slot, worn } = outfit[index]!
    if (worn) mask |= 1 << layer
    // Format 2 bakes sample a single surface in the default outfit.
    else for (let i = 0; i < mesh.indices.length / 3; i++) covered.push(triangles + i)
    triangles += mesh.indices.length / 3
    const offset = start
    start += mesh.joints.length
    return {
      mesh,
      extras: { automataLayer: layer, automataSlot: slot },
      uv: coordinates.garment.slice(offset / 2, start / 2),
      binding: {
        _CLOTH_PARTICLES: cloth.garment['_CLOTH_PARTICLES'].subarray(offset, start),
        _CLOTH_WEIGHTS: cloth.garment['_CLOTH_WEIGHTS'].subarray(offset, start),
      },
    }
  })
  return {
    mask: mask >>> 0,
    covered,
    particles: cloth.particles,
    parts: [
      {
        mesh: body,
        extras: { automataLayer: 0, automataSlot: 'body' },
        uv: coordinates.body,
        binding: {
          _CLOTH_PARTICLES: new Uint8Array(body.joints.length),
          _CLOTH_WEIGHTS: new Float32Array(body.joints.length),
        },
      },
      ...layers,
      { mesh: hair, extras: { automataLayer: 31, automataSlot: 'hair' }, uv: coordinates.hair, binding: cloth.hair },
    ],
  }
}
