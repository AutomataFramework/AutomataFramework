import type { Garment3D } from '../recipe-outfit/outfit.ts'
import { point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { finishGarment3D } from './finish.ts'
import { fitting3D, type Fitting3D } from '../garment-drape/fitting.ts'
import { facets3D, type Facet3D } from '../garment-sew/cast.ts'
import { bandVertices, coverBody3D } from './cover.ts'
import { bindCloth } from '../cloth/cloth-bind.ts'

/**
 * Constructs layered garments for a body.
 * @param body - Body mesh to dress.
 * @param outfit - Outfit recipe.
 */
export function buildOutfit(body: BodyMesh, outfit: Garment3D[]) {
  return fitOutfit3D(fitting3D(body), outfit)
}

export function fitOutfit3D(fitting: Fitting3D, outfit: Garment3D[]) {
  const { body } = fitting
  const supports = new Map<number, Facet3D[]>()
  const arms = body.rig.joints.map(({ name }) => /^(upperarm|lowerarm|hand)_/.test(name))
  const ranks = outfit.map(({ layer }, index) => layer ?? index + 1)
  const order = [...outfit.keys()].toSorted((a, b) => ranks[a]! - ranks[b]!)
  const layers: ReturnType<typeof finishGarment3D>[] = []
  const draped = outfit.some(({ panels }) => panels.some(({ on }) => on.startsWith('sling')))
  for (const index of order) {
    const garment = outfit[index]!
    const rank = ranks[index]!
    const beneath = [...supports].flatMap(([level, facets]) => (level < rank ? facets : []))
    const depth = ranks.filter((other) => other < rank).length
    const layer = finishGarment3D(fitting, garment, depth, beneath)
    layers[index] = layer
    if (draped && garment.worn && garment.cut === 'tailored') {
      const support = supports.get(rank) ?? []
      supports.set(rank, support)
      const vertices = Array.from({ length: layer.positions.length / 3 }, (_, i) => ({
        point: point3D(layer.positions, 3 * i),
        normal: point3D(layer.normals, 3 * i),
        joints: [],
      }))
      // A strap passes under the arms.
      const sleeve = (vertex: number) =>
        [0, 1, 2, 3].reduce(
          (sum, slot) => sum + (arms[layer.joints[4 * vertex + slot]!] ? layer.weights[4 * vertex + slot]! : 0),
          0,
        ) > 0.5
      support.push(
        ...facets3D(
          vertices,
          layer.indices.filter((_, i) => !sleeve(layer.indices[i - (i % 3)]!)),
        ),
      )
    }
  }
  const groups = new Map<number, { surface: number[]; bands: number[] }>()
  const free: number[] = [],
    pins: number[] = [],
    rigid: number[] = []
  let start = 0
  for (const [index, layer] of layers.entries()) {
    const count = layer.positions.length / 3
    for (const vertex of layer.free) free.push(start + vertex)
    for (const pin of layer.pins) pins.push(start + pin)
    const item = outfit[index]!
    if (item.worn) {
      const rank = ranks[index]!
      const group = groups.get(rank) ?? { surface: [], bands: [] }
      groups.set(rank, group)
      const bands = bandVertices(fitting, item, layer.positions)
      for (let i = 0; i < count; i++) (bands.has(i) ? group.bands : group.surface).push(start + i)
    }
    if (outfit[index]!.weave === 'leather') for (let i = 0; i < count; i++) rigid.push(start + i)
    start += count
  }
  return {
    layers,
    rig: body.rig,
    groups: [...groups].toSorted(([a], [b]) => a - b).map(([, group]) => group),
    panels: outfit.flatMap((item) => item.panels),
    free,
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
  garment: ReturnType<typeof buildOutfit>,
  hair: ReturnType<typeof import('../hair/hair-build.ts').fitHair3D>,
  outfit: Garment3D[],
  coordinates: { body: number[]; garment: number[]; hair: number[]; cards: number[] },
) {
  const cloth = bindCloth(garment, hair)
  // Skin under tailored cloth moves to its own layer, so no pose can push it through.
  const split = outfit.length < coveredLayer
  const { seen, hidden } = coverBody3D(
    body,
    split ? garment.layers.filter((_, i) => outfit[i]!.worn && outfit[i]!.cut === 'tailored') : [],
  )
  const skin = {
    material: 0,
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
    const { slot, worn, layer: order } = outfit[index]!
    if (worn) mask |= 1 << layer
    // Format 2 bakes sample a single surface in the default outfit.
    else for (let i = 0; i < mesh.indices.length / 3; i++) covered.push(triangles + i)
    triangles += mesh.indices.length / 3
    const offset = start
    start += mesh.joints.length
    return {
      mesh,
      extras: {
        automataLayer: layer,
        automataSlot: slot,
        ...(worn && outfit[index]!.wears && { automataWears: true }),
        ...(order !== undefined && order !== layer && { automataLayerOrder: order }),
      },
      material: 0,
      uv: coordinates.garment.slice(offset / 2, start / 2),
      binding: {
        _CLOTH_PARTICLES: cloth.garment['_CLOTH_PARTICLES'].subarray(offset, start),
        _CLOTH_WEIGHTS: cloth.garment['_CLOTH_WEIGHTS'].subarray(offset, start),
      },
    }
  })
  covered.push(...Array.from({ length: hidden.length / 3 }, (_, i) => triangles + i))
  triangles += hidden.length / 3
  // Splats sample the original hair surface. The painted eyes already include lashes.
  for (const { indices, afterFinish } of hair.layers) {
    if (afterFinish) for (let i = 0; i < indices.length / 3; i++) covered.push(triangles + i)
    triangles += indices.length / 3
  }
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
      ...hair.layers.map(({ layer, indices, afterFinish }) => ({
        afterFinish,
        mesh: { ...hair, indices },
        extras: { automataLayer: 31, automataSlot: 'hair', automataCardLayer: layer },
        material: afterFinish ? (layer === 1 ? 1 : 2) : 0,
        uv: afterFinish ? coordinates.cards : coordinates.hair,
        binding: cloth.hair,
      })),
    ],
  }
}
