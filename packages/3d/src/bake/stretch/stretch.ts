import { checkPoses, mappedParts } from '../../check-poses/poses.ts'
import { binding, restPose, rigFor, skinPose, transforms } from '../../check-poses/skin.ts'
import type { Model } from '../../models/model.ts'
import type { Skin } from '../../models/skins.ts'

function twiceArea(points: Float64Array, indices: number[], start: number) {
  const a = indices[start]! * 3,
    b = indices[start + 1]! * 3,
    c = indices[start + 2]! * 3
  const x = points[b]! - points[a]!,
    y = points[b + 1]! - points[a + 1]!,
    z = points[b + 2]! - points[a + 2]!
  const u = points[c]! - points[a]!,
    v = points[c + 1]! - points[a + 1]!,
    w = points[c + 2]! - points[a + 2]!
  return Math.sqrt((y * w - z * v) ** 2 + (z * u - x * w) ** 2 + (x * v - y * u) ** 2)
}

// Keep one posed vertex buffer per garment. The pose reader updates only
// descendants of the bending joint and restores the preceding bend.
export function garmentStretch(model: Model, skin: Skin, names?: Record<string, string>) {
  const growth = new Map<number, Float64Array>()
  let rig
  try {
    rig = rigFor(model)
  } catch {
    // bakeModel reports unsupported rigs through layerReportError.
    return growth
  }
  if (!rig) return growth
  const rest = restPose(rig)
  const order = binding(model, rig)
  const garments = model.meshes.flatMap((mesh, part) => {
    if ((mesh.regions?.[0] ?? 0) < 16) return []
    const primitive = skin.primitives[part]!
    const joint = primitive.joints[primitive.weights.findIndex((weight) => weight > 0)]
    if (!primitive.weights.some((weight, i) => weight && primitive.joints[i] !== joint)) return []
    const positions = new Float64Array(mesh.positions.length)
    const update = skinPose(rest, order, primitive, { positions: Float64Array.from(mesh.positions) }, { positions })
    const { indices } = mesh
    const areas = Float64Array.from({ length: indices.length / 3 }, (_, i) => twiceArea(positions, indices, i * 3))
    const factors = new Float64Array(areas.length).fill(1)
    growth.set(part, factors)
    return [{ positions, indices, areas, factors, update }]
  })
  if (!garments.length) return growth
  for (const { rotations } of checkPoses(rig, mappedParts(names))) {
    const joint = rotations.findIndex((value, i) => rest.rotations[i] !== value) >> 2
    if (joint < 0) continue
    const matrices = transforms(rig, rotations)
    for (const { positions, indices, areas, factors, update } of garments) {
      if (!update(joint, matrices)) continue
      for (let i = 0; i < areas.length; i++) {
        if (!areas[i] || factors[i] === 2.5) continue
        const ratio = twiceArea(positions, indices, i * 3) / areas[i]!
        if (ratio > factors[i]!) factors[i] = ratio > 2.5 ? 2.5 : ratio
      }
    }
  }
  return growth
}
