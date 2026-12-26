import type { Rows } from '../../shared/records.ts'

export const pondSlots = (draw: Rows) => ({
  get time() {
    return draw(6).y
  },
  get flow() {
    return draw(6).zw
  },
  get depth() {
    return draw(7).x
  },
  get size() {
    return draw(7).yz
  },
  get width() {
    return draw(7).y
  },
  get length() {
    return draw(7).z
  },
  get origin() {
    return draw(8).xyz
  },
})
