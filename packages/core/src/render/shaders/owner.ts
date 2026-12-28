import { Fn, attribute, varying, mrt, uniform, vec4 } from 'three/tsl'
import type { NodeBuilder, Node, Object3D } from 'three/webgpu'

const ownerId = Symbol('owner id')
type Pickable = Object3D & { [ownerId]?: number }

/**
 * Gives a drawn thing the id that a pick reads. 0 is the id of nothing.
 * @param object - Object to identify.
 * @param id - Unsigned sixteen-bit picking ID.
 */
export function setOwner(object: Object3D, id: number) {
  if (!Number.isInteger(id) || id < 0 || id > 65535)
    throw Error(
      `"${object.name || object.type}" has the owner id ${id}. An owner id is a whole number from 0 to 65,535.`,
    )
  const drawn: Pickable = object
  drawn[ownerId] = id
}
export const ownerOf = (object: Object3D) => (object as Pickable)[ownerId] ?? 0

/**
 * Packs an id into the two 8-bit channels of an owner picture, the low byte in red.
 * @param id - Picking ID to encode.
 */
export const packOwner = (id: Node<'float'>) => vec4(id.mod(256), id.div(256).floor(), 0, 255).div(255)
/**
 * The id in a texel of an owner picture.
 * @param texel - Shader sample containing an owner ID.
 */
export const unpackOwnerNode = (texel: Node<'vec4'>) => texel.r.mul(255).round().add(texel.g.mul(255).round().mul(256))
/**
 * The ids in the bytes of an owner picture.
 * @param bytes - Packed owner pixels.
 */
export const unpackOwner = (bytes: Uint8Array) =>
  Uint16Array.from({ length: bytes.length / 4 }, (_, index) => bytes[index * 4]! + 256 * bytes[index * 4 + 1]!)

/** The one output that every program of a renderer shares, so no material has to know about picking. */
export function ownerOutput() {
  const id = uniform(0)
  const owner = Fn((builder: NodeBuilder) => {
    const packed = packOwner(id)
    if (!builder.geometry?.hasAttribute('ownerRegion')) return packed
    const region = varying(attribute<'float'>('ownerRegion', 'float')).setInterpolation('flat')
    return vec4(packed.rg, region, packed.a)
  })()
  return { id, output: mrt({ owner }).setClearColor('owner', 0x000000, 0) }
}
