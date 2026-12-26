import { pondRows } from './layout.ts'
import type { Rows } from '../../shared/records.ts'

export const pondSlots = (draw: Rows) => ({
  get time() {
    return draw(pondRows.flow.index).y
  },
  get flow() {
    return draw(pondRows.flow.index).zw
  },
  get depth() {
    return draw(pondRows.size.index).x
  },
  get size() {
    return draw(pondRows.size.index).yz
  },
  get width() {
    return draw(pondRows.size.index).y
  },
  get length() {
    return draw(pondRows.size.index).z
  },
  get origin() {
    return draw(pondRows.origin.index).xyz
  },
})
