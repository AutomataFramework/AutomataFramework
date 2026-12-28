import { grow } from '../../appearance/weather.ts'
import { clamp } from '@automataframework/core'
export function puddleClock() {
  let grown: number | undefined
  let capture: number | undefined
  let time = 0
  let rain = 0
  return {
    reset(value?: number) {
      capture = value === undefined ? undefined : clamp(value)
      grown = capture
    },
    advance(seconds: number) {
      if (seconds < time) {
        grown = undefined
        capture = undefined
      } else if (grown !== undefined) grown = grow(grown, rain, seconds - time)
      time = seconds
    },
    sample(value: number) {
      rain = value
      grown ??= Number(rain > 0)
      return {
        get grown() {
          return grown ?? Number(rain > 0)
        },
        get still() {
          return capture ?? Number(rain > 0)
        },
        get seconds() {
          return time
        },
      }
    },
  }
}
