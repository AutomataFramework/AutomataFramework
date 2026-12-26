import type { Feedback } from '@automataframework/core'
import { motionLevel } from '../../settings/motion.ts'

export type Fade = Extract<Feedback, { type: 'fade' }>

/** The swap stays in the hold. Less motion shortens only the visible ends. */
export function black(fade: Fade, tick: number, motion: number): number {
  const elapsed = tick - fade.at
  const left = fade.out + fade.hold + fade.in - elapsed
  if (motion === motionLevel.off || elapsed < 0 || left <= 0) return 0
  const share = motion === motionLevel.reduced ? 0.4 : 1
  if (elapsed < fade.out) return Math.max(0, 1 - (fade.out - elapsed) / (share * fade.out))
  return left < fade.in ? Math.max(0, 1 - (fade.in - left) / (share * fade.in)) : 1
}
