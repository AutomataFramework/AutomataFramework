import { type Projection, type Vector3D, subtract3D, length3D } from '@automataframework/core'

export type Detail3D = {
  id: string
  size: number[]
  budget: { limits: { far: number } }
  impostor: { directions: Vector3D[]; span: number; side: number }
}
/**
 * Chooses model detail from viewing distance or orthographic height.
 * @param model - Model dimensions and detail budget.
 * @param eye - Camera position.
 * @param base - Model base position.
 * @param projection - Lens used to judge apparent size.
 */
export function selectDetail(model: Detail3D, eye: Vector3D, base: Vector3D, projection?: Projection) {
  const { id, size, budget } = model
  const center = { ...base, y: base.y + size[1]! / 2 }
  const distance = projection?.type === 'orthographic' ? projection.height : length3D(subtract3D(eye, center))
  const level = distance <= budget.limits.far * 0.5 ? 'lod0' : 'lod1'
  return { level, asset: id + '-' + level, position3D: base }
}
export function cardVertices3D({ side, span }: Detail3D['impostor'], view: number) {
  const vertex = (u: number, v: number) => {
    const x = ((view % 4) * 128 + u * side) / 512
    const y = (Math.floor(view / 4) * 128 + v * side) / 512
    return [(u - 0.5) * span, (0.5 - v) * span, 0, 0, 0, 1, x, y, 1, 1, 1]
  }
  const quad = [0, 1, 3, 3, 2, 0]
  return new Float32Array(quad.flatMap((index) => vertex(index >> 1, index & 1)))
}
/**
 * Lists asset paths for both levels of model detail.
 * @param root - Directory containing detail assets.
 */
export function detailAssets({ id }: Detail3D, root: string) {
  return ['lod0', 'lod1'].map((name) => ({
    kind: 'model3D' as const,
    id: id + '-' + name,
    path: root + name + '.glb',
    surface: 'mesh' as const,
  }))
}
/**
 * Builds the edges of a box at its base position.
 * @param size - Box dimensions.
 * @param base - Origin at the box base.
 * @param thickness - Width of each edge.
 */
export function boxEdges(size: number[], base: Vector3D, thickness = 0.025) {
  const edges = []
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const offset = size.map((length, i) => (i === axis ? 0 : (length * (i === (axis + 1) % 3 ? a : b)) / 2))
        const edge = size.map((length, i) => (i === axis ? length + thickness : thickness))
        edges.push({
          position3D: { x: base.x + offset[0]!, y: base.y + size[1]! / 2 + offset[1]!, z: base.z + offset[2]! },
          scale3D: { x: edge[0]!, y: edge[1]!, z: edge[2]! },
        })
      }
  return edges
}
