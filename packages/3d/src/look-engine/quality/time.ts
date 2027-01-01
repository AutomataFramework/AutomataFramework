import type { QualityLevel } from '@automataframework/core'
import { dynamicResolution, resolutionFeedback } from './scale.ts'

// Apply the last completed measurement at the next frame boundary. A query may
// arrive several frames later, including after the caller switched quality.
export function frameClock3D(
  cpu: boolean,
  options: { now?: () => number; timing?: (ms: number) => void; adaptive?: boolean; ultra?: boolean },
  adjust: (ms: number) => unknown,
) {
  const adaptive = options.adaptive ?? options.ultra
  const now = options.now
  let elapsed: number | undefined, start: number | undefined
  function sample(ms: number) {
    options.timing?.(ms)
    if (adaptive) elapsed = ms
  }
  const enabled = adaptive || !!options.timing
  return {
    report: enabled && !cpu ? sample : undefined,
    begin() {
      if (elapsed !== undefined) {
        const ms = elapsed
        elapsed = undefined
        adjust(ms)
      }
      if (enabled && cpu) start = now?.()
    },
    end() {
      if (!now || start === undefined) return
      const duration = now() - start
      start = undefined
      sample(duration)
    },
  }
}

export function frameTiming(
  film: Parameters<typeof resolutionFeedback>[0] & Pick<NonNullable<Parameters<typeof dynamicResolution>[1]>, 'passes'>,
  options: Parameters<typeof frameClock3D>[1] & Parameters<typeof dynamicResolution>[1],
  enabled: () => boolean,
) {
  let active: QualityLevel = 'medium',
    scale = 1
  let clock: ReturnType<typeof frameClock3D> | undefined
  const { frameTime, reset } = resolutionFeedback(film, (tier, factor) => {
    active = tier
    scale = factor
  })

  return {
    frameTime(milliseconds: number) {
      if (clock && enabled()) frameTime(milliseconds)
    },
    activeQuality: () => active,
    scale: () => scale,
    activate(level: QualityLevel, webgpu: boolean, now: () => number) {
      active = level
      scale = 1
      clock = undefined
      if (!enabled()) return
      reset(
        active,
        dynamicResolution(active, {
          ...options,
          get passes() {
            return film.passes
          },
          webgpu,
        }),
      )
      clock = frameClock3D(true, { ...options, now: options.now ?? now }, frameTime)
    },
    begin() {
      clock?.begin()
    },
    end() {
      clock?.end()
    },
  }
}
