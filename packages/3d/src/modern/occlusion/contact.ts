import { contactLimit, contactStride } from '../../shaders/shared/layout.ts'
import type { ContactPool3D } from '../../index.ts'
export function packContacts(data: Float32Array, pools: readonly ContactPool3D[] = []) {
  let offset = data.length - contactLimit * contactStride
  data.fill(0, offset)
  for (const {
    position3D: { x, y, z },
    radius,
    strength,
    aspect = 1.2,
  } of pools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([x, y, z, radius, strength, aspect], offset)
    offset += contactStride
    if (offset === data.length) break
  }
}
