import { layerRoom } from '../garment-drape/layers.ts'
import type { Garment3D } from '../recipe-outfit/outfit.ts'
import type { BodyMesh } from '../garment-cut/garment-fit.ts'
import { finishGarment3D } from './finish.ts'
import { fitting3D, type Fitting3D } from '../garment-drape/fitting.ts'
import { facets, syncStacked, tuckWaist, tuckBoots } from '../outfit-sync/sync.ts'
import { type Facet3D } from '../garment-sew/cast.ts'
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

const trunk = (item: Garment3D) => item.panels.every(({ on }) => on === 'torso')
export function fitOutfit3D(fitting: Fitting3D, outfit: Garment3D[]) {
  const { body } = fitting
  const supports = new Map<number, Facet3D[]>()
  const ranks = outfit.map(({ layer }, index) => layer ?? index + 1)
  const order = [...outfit.keys()].toSorted((a, b) => ranks[a]! - ranks[b]!)
  const layers: (ReturnType<typeof finishGarment3D> & { coverPositions?: Float32Array })[] = []
  const worn: number[] = []
  outfit = outfit.map((item) => {
    if (item.panels.length === 1 && !item.seams?.length) {
      const panel = item.panels[0]!
      if (panel.on === 'band') return { ...item, panels: [{ ...panel, nu: 2 * panel.nu - 1 }] }
      if (
        !item.cut &&
        panel.on === 'torso' &&
        panel.along.at(-1)?.at === 'neck_01' &&
        Math.abs(panel.around[1] - panel.around[0]) < 1
      )
        return { ...item, panels: [{ ...panel, nv: 2 * panel.nv - 1 }] }
    }
    return item
  })

  for (const index of order) {
    const garment = outfit[index]!
    const rank = ranks[index]!
    const beneath = [...supports].flatMap(([level, triangles]) => (level < rank ? triangles : []))
    const depth = ranks.filter((other) => other < rank).length
    const pattern =
      garment.cut === 'tailored'
        ? layerRoom(
            fitting.figure(garment.hang),
            garment,
            outfit.filter((item, i) => item.worn && ranks[i]! > rank),
          )
        : garment
    const layer = finishGarment3D(
      fitting,
      pattern,
      depth,
      beneath,
      outfit.some((item, i) => item.worn && ranks[i]! > rank),
    )
    if (
      garment.panels.some((p) => p.on.startsWith('leg-')) &&
      outfit.some(
        (item, i) =>
          item.worn &&
          ranks[i]! > rank &&
          item.panels.some((p) => p.on === 'torso' && p.along.some((s) => s.at === 'pelvis' && (s.drop ?? 0) > 0)),
      )
    )
      tuckWaist(fitting, layer)
    layers[index] = layer
    if (garment.worn) {
      const prior = worn.filter((i) => ranks[i]! < rank)
      let rebuild = false
      if (garment.panels.every(({ on }) => on.startsWith('foot-')))
        for (const i of prior) {
          if (!outfit[i]!.panels.some(({ on }) => on.startsWith('leg-'))) continue
          const legs = layers[i]!
          legs.coverPositions = legs.positions.slice()
          tuckBoots(fitting, legs, layer, garment.panels.length)
          rebuild = true
        }
      if (trunk(garment) && !garment.cut) {
        const i = prior.findLast((other) => trunk(outfit[other]!))
        if (i !== undefined) {
          syncStacked(fitting, layers[i]!, layer)
          rebuild = true
        }
      }
      worn.push(index)
      if (rebuild) supports.clear()
      for (const i of rebuild ? worn : [index]) {
        const level = ranks[i]!
        const support = supports.get(level) ?? []
        support.push(...facets(layers[i]!))
        supports.set(level, support)
      }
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
  const { strandIds, strandArc, capVertices, supports, ...surface } = hair
  const cloth = bindCloth(garment, { ...surface, strandIds, strandArc, capVertices, ...(supports && { supports }) })
  // Skin under tailored cloth moves to its own layer, so no pose can push it through.
  const split = outfit.length < coveredLayer
  const { seen, hidden } = coverBody3D(
    body,
    split
      ? garment.layers
          .filter((_, i) => outfit[i]!.worn && outfit[i]!.cut === 'tailored')
          .map((layer) => ({ indices: layer.indices, positions: layer.coverPositions ?? layer.positions }))
      : [],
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
