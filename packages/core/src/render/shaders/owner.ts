import { mrt, uniform, vec4 } from 'three/tsl'
import type { Node, Object3D } from 'three/webgpu'

const ids = new WeakMap<Object3D, number>()

/** Gives a drawn thing the id that a pick reads. 0 is the id of nothing. */
export function setOwner(object: Object3D, id: number) {
  if (!Number.isInteger(id) || id < 0 || id > 65535)
    throw Error(
      `"${object.name || object.type}" has the owner id ${id}. An owner id is a whole number from 0 to 65,535.`,
    )
  ids.set(object, id)
}
export const ownerOf = (object: Object3D) => ids.get(object) ?? 0

/** Packs an id into the two 8-bit channels of an owner picture, the low byte in red. */
const packOwner = (id: Node<'float'>) => vec4(id.mod(256), id.div(256).floor(), 0, 255).div(255)
/** The id in a texel of an owner picture. */
export const unpackOwnerNode = (texel: Node<'vec4'>) => texel.r.mul(255).round().add(texel.g.mul(255).round().mul(256))
/** The ids in the bytes of an owner picture. */
export const unpackOwner = (bytes: Uint8Array) =>
  Uint16Array.from({ length: bytes.length / 4 }, (_, index) => bytes[index * 4]! + 256 * bytes[index * 4 + 1]!)

/** The one output that every program of a renderer shares, so no material has to know about picking. */
export function ownerOutput() {
  const id = uniform(0)
  return { id, output: mrt({ owner: packOwner(id) }).setClearColor('owner', 0x000000, 0) }
}
