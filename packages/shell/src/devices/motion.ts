import { setMotion, type Context } from '@automataframework/core'
import type { createSettings, Settings } from '../settings/settings.ts'

export function followMotion(settings: ReturnType<typeof createSettings>, own: Context, apply = setMotion) {
  let previous: Settings['motion'] | undefined
  return settings.subscribe(({ motion }) => {
    if (motion === previous) return
    previous = motion
    apply(motion, own)
  })
}
