import { clampLength2D, type Feedback } from '@automataframework/core'
import type { Settings } from '../../settings/settings.ts'

import { sidesFrom2D } from '../../touch-layout/edge-pointer.ts'
type Options = Pick<Settings, 'shakeStrength' | 'hitFlash' | 'motion'>

/** Shake and flash run on the display clock. Death follows the game's tick, including pauses. */
export function createFeelDisplay() {
  let trauma = 0
  let shaken = 0
  let kicked = 0
  let kick = { x: 0, y: 0 }
  let flashed = -Infinity
  let sides = sidesFrom2D()
  let peak = 0
  let death: Extract<Feedback, { type: 'death' }> | undefined
  const remaining = (now: number) => Math.max(0, trauma - (now - shaken) / 500)
  function remainingKick(now: number) {
    const share = Math.max(0, 1 - (now - kicked) / 150)
    return { x: kick.x * share, y: kick.y * share }
  }
  return {
    held: (): Feedback[] => (death ? [death] : []),
    add(items: Feedback[], now: number) {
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
      if (strongest) {
        const [x, y, z] = strongest.direction
        const prior = remainingKick(now)
        kick = clampLength2D({ x: prior.x + x * strongest.strength, y: prior.y + (y || -z) * strongest.strength }, 1)
        kicked = now
      }
      if (shake) {
        trauma = Math.min(1, remaining(now) + shake)
        shaken = now
      }
    },
    frame(now: number, tick: number, settings: Options, suppressShake = false, clientWidth = 0, scale = 1) {
      const width = clientWidth / (scale || 1)
      const motion = 1 - settings.motion / 2
      const light = settings.hitFlash ? motion : 0
      const distance = suppressShake ? 0 : ((8 * remaining(now) ** 2 * settings.shakeStrength) / 100) * motion
      const impulse = suppressShake ? 0 : (width * motion * settings.shakeStrength) / 100
      const offset = remainingKick(now)
      const angle = (now - shaken) * 0.15
      const fade = Math.max(0, 1 - (now - flashed) / 300)
      const x = distance * Math.cos(angle) + impulse * offset.x
      const y = distance * Math.sin(angle) + impulse * offset.y
      if (death && (tick < death.at || tick >= death.at + death.ticks)) death = undefined
      return {
        x,
        y,
        translate: scale && (x || y) ? `${x * scale}px ${y * scale}px` : '',
        sides,
        flash: peak * fade * light,
        band: peak < 0.5 ? 4 : 9,
        edge: fade * light,
        dark: death ? Math.min(1, (tick - death.at) / 18) * light : 0,
        running: (impulse > 0 && (offset.x !== 0 || offset.y !== 0)) || distance > 0 || fade > 0 || !!death,
      }
    },
  }
}
