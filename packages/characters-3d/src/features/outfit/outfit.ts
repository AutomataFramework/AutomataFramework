import type { Garment3D } from '../outfit-schema/schema.ts'
import type { BodyMesh, surface } from '../garment-fit/garment-fit.ts'
import { finishGarment3D } from '../garment-finish/finish.ts'
import { coverBody3D } from '../body-cover/cover.ts'
import { bindCloth3D } from '../cloth-bind/cloth-bind.ts'

export function buildOutfit3D(body: BodyMesh, outfit: Garment3D[]) {
  const layers = outfit.map((garment, depth) => finishGarment3D(body, garment, depth))
  const pins: number[] = [],
    rigid: number[] = []
  let start = 0
  for (const [index, layer] of layers.entries()) {
    const count = layer.positions.length / 3
    for (const pin of layer.pins) pins.push(start + pin)
    // Leather keeps its shape while cloth shifts.
    if (outfit[index]!.weave === 'leather') for (let i = 0; i < count; i++) rigid.push(start + i)
    start += count
  }
  return {
    layers,
    pins,
    rigid,
    positions: new Float32Array(layers.flatMap((layer) => Array.from(layer.positions))),
    joints: layers.flatMap((layer) => layer.joints),
    weights: layers.flatMap((layer) => layer.weights),
  }
}
/** The layer that holds skin hidden by the worn outfit. It is off by default. */
const coveredLayer = 30
export function outfitLayers3D(
  body: BodyMesh,
  garment: ReturnType<typeof buildOutfit3D>,
  hair: ReturnType<typeof surface>,
  outfit: Garment3D[],
  coordinates: { body: number[]; garment: number[]; hair: number[] },
) {
  const cloth = bindCloth3D(garment, hair)
  // Skin under tailored cloth moves to its own layer, so no pose can push it through.
  const split = outfit.length < coveredLayer
  const { seen, hidden } = coverBody3D(
    body,
    split ? garment.layers.filter((_, i) => outfit[i]!.worn && outfit[i]!.cut === 'tailored') : [],
  )
  const skin = {
    uv: coordinates.body,
    binding: {
      _CLOTH_PARTICLES: new Uint8Array(body.joints.length),
      _CLOTH_WEIGHTS: new Float32Array(body.joints.length),
    },
  }
  let mask = 1 | (1 << 31),
    start = 0,
    triangles = seen.length / 3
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
  covered.push(...Array.from({ length: hidden.length / 3 }, (_, i) => triangles + i))
  return {
    mask: mask >>> 0,
    covered,
    particles: cloth.particles,
    parts: [
      { mesh: { ...body, indices: seen }, extras: { automataLayer: 0, automataSlot: 'body' }, ...skin },
      ...layers,
      ...(hidden.length
        ? [
            {
              mesh: { ...body, indices: hidden },
              extras: { automataLayer: coveredLayer, automataSlot: 'covered' },
              ...skin,
            },
          ]
        : []),
      { mesh: hair, extras: { automataLayer: 31, automataSlot: 'hair' }, uv: coordinates.hair, binding: cloth.hair },
    ],
  }
}
