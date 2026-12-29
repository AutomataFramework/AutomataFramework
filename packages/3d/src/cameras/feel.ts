import { type Spring, clamp, inverseLerp, secondsFromTicks, springToward } from '@automataframework/core'
import type { CameraSettings, CameraTarget } from '../camera-content/settings.ts'

export function updateFeel3D(
  { widen, dip }: { widen: Spring; dip: Spring },
  { velocity3D: { x, z }, landed }: CameraTarget,
  extra: number,
  { widenFrom, widenFull, widenMost, dip: { from: dipFrom, most: dipMost } }: CameraSettings['shoulder'],
) {
  const seconds = secondsFromTicks(1)
  const share = clamp(inverseLerp(widenFrom, widenFull, Math.sqrt(x * x + z * z)))
  springToward(widen, Math.min(widenMost, share * widenMost + extra), { speed: 1.2, bounce: 0 }, seconds)
  if (landed > 0) {
    dip.value = -dipMost * clamp((landed - dipFrom) / dipFrom) || 0
    dip.velocity = 0
  } else springToward(dip, 0, { speed: 3, bounce: 0.3 }, seconds)
}
