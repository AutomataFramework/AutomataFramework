import { setMotion, type SimulationHost } from '@automataframework/core'
import type { createSettings, Settings } from '../settings/settings.ts'

export function followMotion(settings: ReturnType<typeof createSettings>, own: SimulationHost, apply = setMotion) {
  let previous: Settings['motion'] | undefined
  return settings.subscribe(({ motion, hitFlash, flags }) => {
    if (flags) own.flags = flags
    else delete own.flags
    own.hitFlash = hitFlash
    if (motion === previous) return
    previous = motion
    apply(motion, own)
  })
}
