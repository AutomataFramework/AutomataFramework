import type { Node, TextureNode } from 'three/webgpu'
import type { Rows, Scalar, Triple, Records } from '../../shaders/shared/records.ts'
import type { lampSlots } from '../../shaders/shared/lamps.ts'
import type { sunVisibility } from '../../shaders/shared/shadows/visibility.ts'
export type FogLighting = (
  read: Rows,
  limit: number,
  orthographic: boolean,
  mode: 'off' | 'map' | 'cascades',
  shadow?: TextureNode,
  grid?: Records,
) => {
  direction: Triple
  radiance: Triple
  ambientStrength: Scalar
  count: Node<'int'>
  pointLight(index: Node<'int'>): ReturnType<typeof lampSlots>
  shadow: Parameters<typeof sunVisibility>[0]
  mask?(point: Triple): ((index: Node<'int'>) => void) | undefined
}
