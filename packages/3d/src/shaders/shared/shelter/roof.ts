import { Break, Fn, If, Loop, bool, int } from 'three/tsl'
import type { Records, Scalar, Triple } from '../records.ts'
import { uniformRow } from '../layout.ts'

export const environmentHeader = uniformRow(1)
export const sheltered = (record: Records, enabled: Scalar, world: Triple) =>
  Fn(() => {
    const inside = bool(false).toVar()
    If(enabled.notEqual(0), () => {
      const header = record(int(environmentHeader.index)).toVar()
      Loop(int(header.z), ({ i }) => {
        const index = int(header.y).add(i.mul(2))
        const box = record(index).toVar()
        const across = world.x.greaterThanEqual(box.x).and(world.x.lessThanEqual(box.z))
        const along = world.z.greaterThanEqual(box.y).and(world.z.lessThanEqual(box.w))
        If(across.and(along), () => {
          If(world.y.lessThan(record(index.add(1)).x), () => {
            inside.assign(true)
            Break()
          })
        })
      })
    })
    return inside
  })()
