import { clamp } from '../maths/numbers.ts'
type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
export type MouseEnv = {
  events: Events
  surface?: Events & {
    requestPointerLock?(): Promise<void> | void
    ownerDocument?: Events & { pointerLockElement: unknown; exitPointerLock(): void }
  }
  lockLost?(): void
}
type Vector = [number, number]
/** A scroll of this many pixels in one tick is a full push of a `scroll` stick. */
const fullScroll = 40
/** A scroll or pinch smaller than this, in pixels, is a resting finger, not a press. */
const scrollPress = 2
const clicks: Record<number, string> = { 0: 'click:left', 1: 'click:middle', 2: 'click:right' }
const share = (n: number): number => clamp(n / fullScroll, -1, 1)
// A wheel counts in pixels, lines or pages: lines and pages are turned into about as many pixels.
const pixels = (event: WheelEvent): number => (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1)

export function listenToMouse(bindings: () => Record<string, string[]>, env: MouseEnv, onUse: () => void) {
  const bound = () => Object.values(bindings()).flat()
  const amounts = new Map<string, Vector>()
  function nudge(key: string, [across, down]: Vector) {
    const [left, top] = amounts.get(key) ?? [0, 0]
    amounts.set(key, [left + across, top + down])
  }
  const { surface } = env
  const owner = surface?.ownerDocument
  const locked = () => !!surface && owner?.pointerLockElement === surface
  let playing = false
  let acquired = false
  function inPlay(on: boolean) {
    playing = on
    if (!on && locked()) {
      acquired = false
      owner?.exitPointerLock()
    }
  }
  function change() {
    const hadLock = acquired
    acquired = locked()
    if (acquired && !playing) inPlay(false)
    else if (hadLock && !acquired) env.lockLost?.()
  }
  function move(event: Event) {
    if (!playing || !locked()) return
    const { movementX, movementY } = event as MouseEvent
    for (const [action, ids] of Object.entries(bindings()))
      if (ids.includes('move')) {
        nudge(action, [movementX / 100, movementY / 100])
        onUse()
      }
  }
  const takesWheel = (): boolean => bound().some((id) => id.startsWith('scroll') || id.startsWith('pinch'))
  const held = new Set<string>()
  const pending = new Set<string>()
  const fromButton = new Map<number, string>()
  let x = 0,
    y = 0,
    pinch = 0

  const onDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    if (playing && !locked() && bound().includes('move')) surface?.requestPointerLock?.()?.catch(() => {})
    // A Mac's Control and a click is its right click.
    const id = e.button === 0 && e.ctrlKey ? 'click:right' : clicks[e.button]
    if (id === undefined) return
    fromButton.set(e.button, id)
    held.add(id)
    pending.add(id)
    onUse()
  }
  const onUp = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    const id = fromButton.get(e.button)
    if (id !== undefined) held.delete(id)
    fromButton.delete(e.button)
  }
  const onBlur = (): void => {
    held.clear()
    fromButton.clear()
  }
  const onWheel = (event: Event): void => {
    const e = event as WheelEvent
    if (!takesWheel()) return
    e.preventDefault()
    const scale = pixels(e)
    // A pinch on a trackpad comes as a scroll with Control held.
    if (e.ctrlKey) pinch += (e.deltaY ?? 0) * scale
    else {
      x += (e.deltaX ?? 0) * scale
      y += (e.deltaY ?? 0) * scale
    }
    onUse()
  }
  const onMenu = (event: Event): void => {
    if (bound().includes('click:right')) event.preventDefault()
  }
  owner?.addEventListener('pointerlockchange', change)
  surface?.addEventListener('mousemove', move)
  surface?.addEventListener('pointerdown', onDown)
  env.events.addEventListener('pointerup', onUp)
  env.events.addEventListener('blur', onBlur)
  surface?.addEventListener('wheel', onWheel, { passive: false })
  surface?.addEventListener('contextmenu', onMenu)

  const ways: Record<string, () => boolean> = {
    'scroll:up': () => y < -scrollPress,
    'scroll:down': () => y > scrollPress,
    'scroll:left': () => x < -scrollPress,
    'scroll:right': () => x > scrollPress,
    // Fingers closing scroll down, so the page would zoom out; fingers spreading scroll up.
    'pinch:in': () => pinch > scrollPress,
    'pinch:out': () => pinch < -scrollPress,
  }
  return {
    inPlay,
    nudge,
    amount(key: string, action: string, mouse: boolean): Vector | undefined {
      const drag = amounts.get(key)
      const travel = mouse ? amounts.get(action) : undefined
      return drag && travel ? [drag[0] + travel[0], drag[1] + travel[1]] : (drag ?? travel)
    },
    down: (id: string): boolean => held.has(id) || pending.has(id) || ways[id]?.() === true,
    /** This tick's two-finger scroll as a push, or nothing when there was none. */
    scroll(stickAxis: 'horizontal' | 'vertical' | undefined): Vector | undefined {
      if (stickAxis === 'horizontal') return Math.abs(x) > scrollPress ? [share(x), 0] : undefined
      if (stickAxis === 'vertical') return Math.abs(y) > scrollPress ? [0, share(y)] : undefined
      return x === 0 && y === 0 ? undefined : [share(x), share(y)]
    },
    next(): void {
      amounts.clear()
      pending.clear()
      x = y = pinch = 0
    },
    stop(): void {
      inPlay(false)
      owner?.removeEventListener('pointerlockchange', change)
      surface?.removeEventListener('mousemove', move)
      surface?.removeEventListener('pointerdown', onDown)
      env.events.removeEventListener('pointerup', onUp)
      env.events.removeEventListener('blur', onBlur)
      surface?.removeEventListener('wheel', onWheel)
      surface?.removeEventListener('contextmenu', onMenu)
    },
  }
}
