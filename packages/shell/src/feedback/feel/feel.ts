import type { Feedback } from '@automataframework/core'
import type { Settings } from '../../settings/settings.ts'

import { sidesFrom2D } from '../../touch-layout/edge-pointer.ts'
type Options = Pick<Settings, 'shakeStrength' | 'hitFlash' | 'motion'>

/** Shake and flash run on the display clock. Death follows the game's tick, including pauses. */
export function createFeelDisplay() {
  let trauma = 0
  let shaken = 0
  let kicked = 0
  let kick = [0, 0]
  let flashed = -Infinity
  let sides = sidesFrom2D()
  let peak = 0
  let death: Extract<Feedback, { type: 'death' }> | undefined
  const remaining = (now: number) => Math.max(0, trauma - (now - shaken) / 500)
  return {
    held: (): Feedback[] => (death ? [death] : []),
    add(items: Feedback[], now: number) {
      let strongest = 0
      for (const item of items) {
        if (item.type === 'death') death = item
        if (item.type === 'shake') strongest = Math.max(strongest, item.strength)
        if (item.type === 'kick') {
          const [x, y, z] = item.direction
          kick = [x * item.strength, (y || -z) * item.strength]
          kicked = now
        }
        if (item.type === 'flash') {
          sides = sidesFrom2D(item.from2D)
          if (now - flashed >= 1000 / 3) {
            flashed = now
            peak = item.strength
          } else peak = Math.max(peak, item.strength)
        }
      }
      if (strongest) {
        trauma = Math.min(1, remaining(now) + strongest)
        shaken = now
      }
    },
    frame(now: number, tick: number, settings: Options, suppressShake = false, width = 0) {
      const motion = 1 - settings.motion / 2
      const light = settings.hitFlash ? motion : 0
      const distance = suppressShake ? 0 : ((8 * remaining(now) ** 2 * settings.shakeStrength) / 100) * motion
      const impulse = (width * Math.max(0, 1 - (now - kicked) / 150) * motion * settings.shakeStrength) / 100
      const angle = (now - shaken) * 0.15
      const fade = Math.max(0, 1 - (now - flashed) / 300)
      if (death && (tick < death.at || tick >= death.at + death.ticks)) death = undefined
      return {
        x: distance * Math.cos(angle) + impulse * kick[0]!,
        y: distance * Math.sin(angle) + impulse * kick[1]!,
        sides,
        flash: peak * fade * light,
        band: peak < 0.5 ? 4 : 9,
        edge: fade * light,
        dark: death ? Math.min(1, (tick - death.at) / 18) * light : 0,
        running: (impulse > 0 && kick.some(Boolean)) || distance > 0 || fade > 0 || !!death,
      }
    },
  }
}
