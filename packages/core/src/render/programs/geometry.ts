import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three/webgpu'
import type { GeometryKind } from '../contract/types.ts'

type Attributes = Readonly<Record<string, number>>
const place = { position: 3 }
const surface = { ...place, normal: 3, coordinates: 2, tint: 3 }
const splat = { centre: 3, axisA: 3, axisB: 3, axisC: 3, tint: 4, order: 1 }
const skin = { joints: 4, weights: 4 }
/** A pipeline is keyed by its vertex and instance layouts. Each splat is one instanced quad. */
const kinds: Record<GeometryKind, { vertex: Attributes; instance?: Attributes }> = {
  screen: { vertex: place },
  sprite2D: { vertex: place, instance: { centre: 3, axes: 4, region: 2, cutout: 1, tint: 4 } },
  card: { vertex: { ...place, coordinates: 2 } },
  mesh: { vertex: surface },
  instances: { vertex: surface, instance: { columnX: 4, columnY: 4, columnZ: 4, pigment: 4 } },
  skinned: { vertex: { ...surface, ...skin } },
  splat: { vertex: place, instance: splat },
  skinnedSplat: { vertex: place, instance: { ...splat, ...skin } },
}
const quad = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0] as const
/** One triangle covers the screen with no seam. */
const cover = [-1, -1, 0, 3, -1, 0, -1, 3, 0] as const

/**
 * Makes a geometry of one kind from its numbers. What is left out is zero.
 * @param kind - Geometry layout to build.
 * @param numbers - Vertex attribute data.
 */
export function programGeometry(kind: GeometryKind, numbers: Readonly<Record<string, readonly number[]>> = {}) {
  const { vertex, instance } = kinds[kind]
  const geometry = instance ? new InstancedBufferGeometry() : new BufferGeometry()
  const cards = instance && kind !== 'instances'
  const positions = numbers.position ?? (cards ? quad : cover)
  geometry.name = kind
  function attach(
    attributes: Attributes,
    count: number,
    AttributeClass: typeof BufferAttribute | typeof InstancedBufferAttribute,
  ) {
    for (const [name, size] of Object.entries(attributes)) {
      const values = name === 'position' ? positions : (numbers[name] ?? [])
      const length = count * size
      if (values.length && values.length !== length)
        throw Error(`"${name}" takes ${length} numbers and got ${values.length}.`)
      const data = name === 'joints' || name === 'order' ? new Uint32Array(length) : new Float32Array(length)
      data.set(values)
      geometry.setAttribute(name, new AttributeClass(data, size))
    }
  }
  attach(vertex, positions.length / 3, BufferAttribute)
  if (instance) {
    const count = Math.max(1, cards ? (numbers.centre?.length ?? 0) / 3 : (numbers.pigment?.length ?? 0) / 4)
    attach(instance, count, InstancedBufferAttribute)
    if (cards) geometry.setIndex([0, 1, 2, 2, 1, 3])
    ;(geometry as InstancedBufferGeometry).instanceCount = count
  }
  return geometry
}
