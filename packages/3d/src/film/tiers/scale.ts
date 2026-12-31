import { ticksPerSecond } from '@automataframework/core'
import type { FilmTier as ModernTier } from '../outline/graph.ts'
import { qualityPresets } from '../../appearance/passes.ts'
/**
 * Adjusts resolution and quality tiers in response to frame times.
 * @param initial - Starting quality tier.
 * @param options - Pass limits, device capabilities and logging options.
 */
export function dynamicResolution(
  initial: ModernTier,
  options: {
    passes?: import('../../scene.ts').LookSettings['passes'] | undefined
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
  return (milliseconds: number): { tier: ModernTier; scale: number; vintage: boolean } => {
    const minimum = options.passes?.[tier].minimumScale ?? qualityPresets[tier].minimumScale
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
    return { tier, scale, vintage }
  }
}
/**
 * Tracks quality and scale changes and signals fallback.
 * @param options - Scale policy and fallback handler.
 * @param report - Receives the active tier and scale.
 */
export function resolutionFeedback(
  options: { resolutionScale?: number | 'dynamic'; fallback?: () => void },
  report: (tier: ModernTier, scale: number) => void,
) {
  let active: ModernTier,
    scale = 1,
    fallen = false
  let resolution: ReturnType<typeof dynamicResolution>
  function reset(tier: ModernTier, measure: typeof resolution) {
    active = tier
    resolution = measure
    scale = 1
    fallen = false
  }
  function frameTime(milliseconds: number): { tier: ModernTier; scale: number; vintage: boolean } {
    if (typeof options.resolutionScale === 'number')
      return {
        tier: active,
        scale: options.resolutionScale,
        vintage: false,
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
