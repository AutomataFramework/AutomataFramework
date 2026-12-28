import { arcCosine, clamp } from '@automataframework/core'
import type { FigureCloth } from '../cloth/binding.ts'
import type { FigureDeformer } from './types.ts'

type Flexion = Extract<FigureCloth['particles'][number], { kind: 'flexion' }>
/**
 * Writes a joint correction into one offset row without advancing springs.
 * @param node - Joint, rest direction and gain.
 * @param parent - Parent index in the drawn rows, or minus one for a root.
 * @param bones - Drawn joint transforms in three rows per joint.
 * @param offsets - Destination shared with spring particles.
 * @param index - Particle row to write.
 */
export function applyFlexion(node: Flexion, parent: number, bones: Float32Array, offsets: Float32Array, index: number) {
  const at = index * 4
  if (parent < 0) {
    offsets.fill(0, at, at + 3)
    return
  }
  // Squared distance of the rotation matrices equals four times (1 - cos(angle)).
  let squared = 0
  for (let i = 0; i < 12; i++) if (i % 4 !== 3) squared += (bones[node.joint * 12 + i]! - bones[parent * 12 + i]!) ** 2
  const gain = node.gain * (squared < 1e-10 ? 0 : arcCosine(clamp(1 - squared / 4, -1, 1)) / arcCosine(-1))
  const [x, y, z] = node.direction
  for (let axis = 0; axis < 3; axis++) {
    const row = parent * 12 + axis * 4
    offsets[at + axis] = (bones[row]! * x + bones[row + 1]! * y + bones[row + 2]! * z) * gain
  }
}
export function flexion(cloth: FigureCloth): FigureDeformer {
  return {
    id: 'flexion',
    order: 0,
    stage: 'beforeSkin',
    update({ bones, offsets }) {
      const { order, rig } = cloth
      cloth.particles.forEach((node, index) => {
        if (node.kind === 'flexion')
          applyFlexion(node, order.indexOf(rig.joints[order[node.joint]!]!.parent), bones, offsets, index)
      })
    },
  }
}
