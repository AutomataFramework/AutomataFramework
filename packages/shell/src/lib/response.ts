import { clamp, secondsFromTicks } from '@automataframework/core'

export const meterFill = { frequency: 6, dampingRatio: 0.9, initialResponse: 0 }
export const stickReturn = { frequency: 8, dampingRatio: 0.85, initialResponse: 0 }
export const sliceSeconds = secondsFromTicks(1) / 4

export function settled(value: number, velocity: number, target = 0): boolean {
  return Math.abs(value - target) < 0.01 && Math.abs(velocity) < 0.1
}

export function responseFrames(
  node: HTMLElement,
  step: (seconds: number) => void,
  draw: () => boolean,
  snap: () => void,
) {
  const view = node.ownerDocument.defaultView!
  const style = view.getComputedStyle(node)
  let frame: number | undefined
  let last: number

  // Loading can start before the shell sets --mo.
  const reduced = () => Number.parseFloat(style.getPropertyValue('--mo')) < 1
  function stop() {
    if (frame !== undefined) view.cancelAnimationFrame(frame)
    frame = undefined
    snap()
  }
  function advance(now: number) {
    frame = undefined
    if (reduced()) return snap()
    const seconds = clamp((now - last) / 1000, 0, 0.05)
    last = now
    for (let left = seconds; left > 0; left -= sliceSeconds) step(Math.min(left, sliceSeconds))
    if (draw()) snap()
    else frame = view.requestAnimationFrame(advance)
  }
  function start() {
    if (reduced()) return stop()
    if (frame !== undefined) return
    last = view.performance.now()
    frame = view.requestAnimationFrame(advance)
  }
  return { start, stop }
}
