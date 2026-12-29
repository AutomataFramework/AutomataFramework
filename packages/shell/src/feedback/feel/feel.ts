import {
  addCameraKick,
  addCameraTrauma,
  cameraShakeLimits,
  cameraShakeState,
  clamp,
  length2D,
  sampleCameraShake,
  simulationOf,
  type SimulationHost,
  type CameraShakeState,
  type Feedback,
} from '@automataframework/core'
import type { Settings } from '../../settings/settings.ts'

import { sidesFrom2D } from '../../touch-layout/edge-pointer.ts'
type Options = Pick<Settings, 'shakeStrength' | 'hitFlash' | 'motion'>

type Picture = { clientWidth: number; clientHeight: number }

function movement(state: CameraShakeState, tick: number, gain: number, picture?: Picture, scale = 1) {
  const still = { x: 0, y: 0, translate: '', scale: '', moving: false }
  if (!gain) return still
  const { across, up, kick2D, amount } = sampleCameraShake(state, tick)
  const { offsetPixels, kickPixels } = cameraShakeLimits
  const reach = length2D(kick2D) * kickPixels
  if (!amount && !reach) return still
  const x = (across * offsetPixels.x + kick2D.x * kickPixels) * gain
  const y = -(up * offsetPixels.y + kick2D.y * kickPixels) * gain
  const cover =
    picture?.clientWidth && picture.clientHeight && scale
      ? 2 *
        scale *
        gain *
        Math.max(
          (amount * offsetPixels.x + reach) / picture.clientWidth,
          (amount * offsetPixels.y + reach) / picture.clientHeight,
        )
      : 0
  return {
    x,
    y,
    translate: cover && (x || y) ? `${x * scale}px ${y * scale}px` : '',
    // Leave one part in 100,000 for CSS to round down to six significant digits.
    scale: cover ? String((1 + cover) * 1.00001) : '',
    moving: true,
  }
}

export function createFeelDisplay(own?: SimulationHost) {
  let state = cameraShakeState()
  let flashed = -Infinity
  let sides = sidesFrom2D()
  let peak = 0
  let death: Extract<Feedback, { type: 'death' }> | undefined
  return {
    held: (): Feedback[] => (death ? [death] : []),
    add(items: Feedback[], now: number, tick: number, suppressShake = false) {
      let shake = 0
      let strongest: Extract<Feedback, { type: 'kick' }> | undefined
      for (const item of items) {
        if (item.type === 'death') death = item
        if (item.type === 'shake') shake = Math.max(shake, item.strength)
        if (item.type === 'kick' && (!strongest || item.strength > strongest.strength)) strongest = item
        if (item.type === 'flash') {
          sides = sidesFrom2D(item.from2D)
          if (now - flashed >= 1000 / 3) {
            flashed = now
            peak = item.strength
          } else peak = Math.max(peak, item.strength)
        }
      }
      if (suppressShake) return
      if (strongest) {
        const [x, y, z] = strongest.direction
        state = addCameraKick(state, strongest.strength, { x, y: y || -z }, tick)
      }
      if (shake) {
        const seed = own && simulationOf(own)?.state.seed
        state = addCameraTrauma(state, shake, tick, seed ?? tick)
      }
    },
    frame(now: number, tick: number, settings: Options, suppressShake = false, picture?: Picture, scale = 1) {
      const motion = 1 - settings.motion / 2
      const light = settings.hitFlash ? motion : 0
      const gain = suppressShake ? 0 : clamp(settings.shakeStrength / 100, 0, 2) * motion
      const shake = movement(state, tick, gain, picture, scale)
      const fade = Math.max(0, 1 - (now - flashed) / 300)
      if (death && (tick < death.at || tick >= death.at + death.ticks)) death = undefined
      return {
        ...shake,
        sides,
        flash: peak * fade * light,
        band: peak < 0.5 ? 4 : 9,
        edge: fade * light,
        dark: death ? Math.min(1, (tick - death.at) / 18) * light : 0,
        running: shake.moving || fade > 0 || !!death,
      }
    },
  }
}
