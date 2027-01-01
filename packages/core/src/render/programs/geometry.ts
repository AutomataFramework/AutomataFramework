import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three/webgpu'
import type { GeometryKind } from '../contract/types.ts'

type Attribute = readonly [name: string, itemSize: number]
const place = ['position', 3] as const
const surface = [place, ['normal', 3], ['coordinates', 2], ['tint', 3]] as const
const splat = [
  ['centre', 3],
  ['axisA', 3],
  ['axisB', 3],
  ['axisC', 3],
  ['tint', 4],
  ['order', 1],
] as const
const skin = [
  ['joints', 4],
  ['weights', 4],
] as const
/** What each kind of geometry carries, because the library keys a pipeline by it. A splat is one quad for each instance. */
const kinds: Record<GeometryKind, { vertex: readonly Attribute[]; instance?: readonly Attribute[] }> = {
  screen: { vertex: [place] },
  sprite2D: {
    vertex: [place],
    instance: [
      ['centre', 3],
      ['axes', 4],
      ['region', 2],
      ['cutout', 1],
      ['tint', 4],
    ],
  },
  card: { vertex: [place, ['coordinates', 2]] },
  mesh: { vertex: surface },
  instances: {
    vertex: surface,
    instance: [
      ['columnX', 4],
      ['columnY', 4],
      ['columnZ', 4],
      ['pigment', 4],
    ],
  },
  skinned: { vertex: [...surface, ...skin] },
  splat: { vertex: [place], instance: splat },
  skinnedSplat: { vertex: [place], instance: [...splat, ...skin] },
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
  const positions = numbers.position ?? (instance && kind !== 'instances' ? quad : cover)
  geometry.name = kind
  function attach(
    attributes: readonly Attribute[],
    count: number,
    AttributeClass: typeof BufferAttribute | typeof InstancedBufferAttribute,
  ) {
    for (const [name, size] of attributes) {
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
    const count = Math.max(
      1,
      kind === 'instances' ? (numbers.pigment?.length ?? 0) / 4 : (numbers.centre?.length ?? 0) / 3,
    )
    attach(instance, count, InstancedBufferAttribute)
    if (kind !== 'instances') geometry.setIndex([0, 1, 2, 2, 1, 3])
    ;(geometry as InstancedBufferGeometry).instanceCount = count
  }
  return geometry
}
