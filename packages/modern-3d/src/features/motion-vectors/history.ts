import { derived3D, type BoneRows3D } from '@automataframework/3d'

export function poseHistory3D() {
  let previous = new Map<number, { model: Float32Array; rows: BoneRows3D }>()
  return () => {
    const last = previous
    previous = new Map()
    return (data: Float32Array, rows: BoneRows3D) => {
      const owner = data[35]!
      const prior = last.get(owner)
      const model = data.subarray(80, 96)
      if (!previous.has(owner)) previous.set(owner, { model: model.slice(), rows: derived3D(rows, rows.slice()) })
      data.set(prior?.model ?? model, 112)
      if (!prior || (prior.rows.length === rows.length && prior.rows.every((value, index) => value === rows[index])))
        return rows
      return prior.rows
    }
  }
}
