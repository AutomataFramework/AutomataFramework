export const jointLimit3D = 128
/** Each column of a mat3x4 holds one of the top three rows of a skinning matrix. */
export type BoneRows3D = Float32Array<ArrayBuffer>
export function boneRows3D(order: readonly number[], matrices: readonly number[], into?: BoneRows3D): BoneRows3D {
  if (order.length > jointLimit3D)
    throw new RangeError(`Cannot pack ${order.length} joints into ${jointLimit3D} slots.`)
  const rows = into ?? new Float32Array(order.length * 12)
  if (rows.length < order.length * 12) throw new RangeError('The destination cannot hold all bone rows.')
  let offset = 0
  for (const joint of order) {
    if (!Number.isInteger(joint) || joint < 0 || matrices.length < (joint + 1) * 16)
      throw new RangeError(`The pose is missing joint ${joint}.`)
    for (let row = 0; row < 3; row++)
      for (let column = 0; column < 4; column++) rows[offset++] = matrices[joint * 16 + column * 4 + row]!
  }
  return rows
}
