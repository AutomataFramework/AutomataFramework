import { posedRows } from '../../draw/figure.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import { derived, type BoneRows, type Geometry } from '../../index.ts'

const frame = () => new Map<number, { model: Float32Array; rows: BoneRows }>()

export function poseHistory3D() {
  let previous = { rigged: frame(), posed: frame() }
  return () => {
    const last = previous
    previous = { rigged: frame(), posed: frame() }
    return (data: Float32Array, rows: BoneRows, geometry?: Geometry) => {
      const owner = data[figureOffset.owner]!
      const kind = geometry && posedRows.get(geometry) ? 'posed' : 'rigged'
      const current = previous[kind]
      const prior = last[kind].get(owner)
      const model = data.subarray(figureOffset.model, figureOffset.previousClip)
      if (!current.has(owner)) current.set(owner, { model: model.slice(), rows: derived(rows, rows.slice()) })
      data.set(prior?.model ?? model, figureOffset.previousModel)
      if (!prior || (prior.rows.length === rows.length && prior.rows.every((value, index) => value === rows[index])))
        return rows
      return prior.rows
    }
  }
}
