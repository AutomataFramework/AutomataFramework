import { ticksPerSecond } from '@automataframework/core'
import type { ModernTier3D } from '../frame/graph.ts'
import { modernTiers3D } from './table.ts'
export function dynamicResolution3D(
  initial: ModernTier3D,
  options: {
    passes?: import('../../scene.ts').LookSettings3D['passes'] | undefined
    ultra?: boolean
    touch?: boolean
    webgpu?: boolean
    log?: (message: string) => void
  } = {},
) {
  let tier = initial,
    scale = 1,
    late = 0,
    clear = 0,
    headroom = 0,
    vintage = false
  const logged = new Set<string>()
  function report(step: string) {
    if (!logged.has(step)) {
      logged.add(step)
      if (options.log) options.log(step)
      else console.debug('Modern resolution fallback', step)
    }
  }
  return (milliseconds: number) => {
    const minimum = options.passes?.[tier].minimumScale ?? modernTiers3D[tier].minimumScale
    late = milliseconds > 1000 / ticksPerSecond ? late + 1 : 0
    clear = milliseconds < 14 ? clear + 1 : 0
    headroom = milliseconds <= 2000 / 3 / ticksPerSecond && scale === 1 ? headroom + 1 : 0
    if (!vintage && late >= 4) {
      late = 0
      if (scale > minimum) {
        scale = Math.max(minimum, scale - 0.05)
        report('scale')
      } else if (tier === 'low') {
        vintage = true
        report('vintage')
      } else {
        tier = ({ ultra: 'high', high: 'medium', medium: 'low' } as const)[tier]
        report(tier)
      }
    } else if (clear >= 12) {
      scale = Math.min(1, scale + 0.05)
      clear = 0
    }
    if (tier === 'high' && options.webgpu && options.touch === false && options.ultra && headroom >= 120) tier = 'ultra'
    return { tier, scale, vintage, pixelRatio: modernTiers3D[tier].pixelRatio }
  }
}
export function resolutionFeedback3D(
  options: { resolutionScale?: number | 'dynamic'; fallback?: () => void },
  report: (tier: ModernTier3D, scale: number) => void,
) {
  let active: ModernTier3D,
    scale = 1,
    fallen = false
  let resolution: ReturnType<typeof dynamicResolution3D>
  function reset(tier: ModernTier3D, measure: typeof resolution) {
    active = tier
    resolution = measure
    scale = 1
    fallen = false
  }
  function frameTime(milliseconds: number) {
    if (typeof options.resolutionScale === 'number')
      return {
        tier: active,
        scale: options.resolutionScale,
        vintage: false,
        pixelRatio: modernTiers3D[active].pixelRatio,
      }
    const next = resolution(milliseconds)
    if (next.vintage) {
      if (!fallen) options.fallback?.()
      fallen = true
      return next
    }
    if (next.scale !== scale || next.tier !== active) {
      scale = next.scale
      active = next.tier
      report(active, scale)
    }
    return next
  }
  return { reset, frameTime }
}
