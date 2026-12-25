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
