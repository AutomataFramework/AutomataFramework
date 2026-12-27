import type { Host } from '../host/host.ts'

/** Distance in CSS pixels, independent of the game's tick rate. */
export const travel = (milliseconds: number, size: number, held: boolean) =>
  (milliseconds / 1000) * 40 * size * (held ? 4 : 1)

export function roll(node: HTMLElement, host: Host) {
  const keys = new Set<string>()
  const fingers = new Set<number>()
  const press = (event: KeyboardEvent) => {
    const use = host.settings.get().bindings[0]?.keys['use']
    if (event.key !== 'Enter' && !use?.includes(event.code)) return
    event.preventDefault()
    keys.add(event.code)
  }
  const release = (event: KeyboardEvent) => keys.delete(event.code)
  const down = (event: PointerEvent) => {
    if (event.target instanceof Element && node.closest('.view')?.contains(event.target)) fingers.add(event.pointerId)
  }
  const up = (event: PointerEvent) => fingers.delete(event.pointerId)
  const clear = () => {
    keys.clear()
    fingers.clear()
  }
  const listeners = { keydown: press, keyup: release, pointerdown: down, pointerup: up, pointercancel: up, blur: clear }
  for (const [name, fn] of Object.entries(listeners)) window.addEventListener(name, fn as EventListener, true)
  const viewport = node.parentElement!
  let distance = 0
  let before = performance.now()
  let frame = requestAnimationFrame(move)
  function move(now: number) {
    const use = host.settings.get().bindings[0]?.pad['use']
    const pressed = Array.from(navigator.getGamepads?.() ?? []).some(
      (pad) =>
        pad?.connected &&
        pad.buttons.some((button, index) => button.pressed && (index === 0 || use?.includes(`button:${index}`))),
    )
    const held = keys.size > 0 || fingers.size > 0 || pressed
    const scale = Number(getComputedStyle(node).getPropertyValue('--ts')) || 1
    const reading = document.activeElement
    if (reading instanceof HTMLElement && node.contains(reading)) {
      // Keep the focused credit in view until the player returns to Back.
      distance = reading.offsetTop + (viewport.clientHeight + reading.offsetHeight) / 2
    } else distance += travel(Math.max(0, now - before), scale, held)
    before = now
    const top = viewport.clientHeight - distance
    node.style.transform = `translateY(${top}px)`
    if (top + node.offsetHeight <= 0) return host.send('done')
    frame = requestAnimationFrame(move)
  }
  return {
    destroy() {
      cancelAnimationFrame(frame)
      for (const [name, fn] of Object.entries(listeners)) window.removeEventListener(name, fn as EventListener, true)
    },
  }
}
