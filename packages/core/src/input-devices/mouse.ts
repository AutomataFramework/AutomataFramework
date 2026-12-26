import { clamp } from '../numbers/numbers.ts'
type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
export type MouseEnv = {
  events: Events
  surface?: Events & {
    setPointerCapture?(id: number): void
    requestPointerLock?(): Promise<void> | void
    ownerDocument?: Events & { pointerLockElement: unknown; exitPointerLock(): void }
  }
  lockLost?(): void
}
type Vector = [number, number]
const wheelMode = { line: 1, page: 2 }
const pixelsPerLine = 16
const pixelsPerPage = 400

const scrollPress = 2
const clicks: Record<number, string> = { 0: 'click:left', 1: 'click:middle', 2: 'click:right' }
const share = (n: number): number => clamp(n / 40, -1, 1)
const pixels = (event: WheelEvent): number =>
  event.deltaMode === wheelMode.line ? pixelsPerLine : event.deltaMode === wheelMode.page ? pixelsPerPage : 1
export function listenToMouse(
  bindings: () => Record<string, string[]>,
  env: MouseEnv,
  onUse: () => void,
  onClick: (id: string, down: boolean) => void,
) {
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
  let drag: PointerEvent | undefined
  function inPlay(on: boolean) {
    playing = on
    if (!on) drag = undefined
    if (!on && locked()) {
      acquired = false
      owner?.exitPointerLock()
    }
  }
  function change() {
    const hadLock = acquired
    acquired = locked()
    if (acquired) drag = undefined
    if (acquired && !playing) inPlay(false)
    else if (hadLock && !acquired) env.lockLost?.()
  }
  function move(event: Event) {
    const e = event as PointerEvent
    if (!playing || locked() !== (event.type === 'mousemove')) return
    let { movementX, movementY } = e
    if (event.type === 'pointermove') {
      if (!drag || e.pointerId !== drag.pointerId) return
      if (!(e.buttons & 1)) return onUp(event)
      movementX = e.clientX - drag.clientX
      movementY = e.clientY - drag.clientY
      drag = e
    }
    for (const [action, ids] of Object.entries(bindings()))
      if (ids.includes('move')) {
        nudge(action, [movementX / 100, movementY / 100])
        onUse()
      }
  }
  const takesWheel = (): boolean => bound().some((id) => id.startsWith('scroll') || id.startsWith('pinch'))
  const fromButton = new Map<number, string>()
  let x = 0,
    y = 0,
    pinch = 0
  const onDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'mouse') return
    if (playing && !locked() && bound().includes('move')) {
      if (e.button === 0 && !e.ctrlKey) {
        drag = e
        if (event.isTrusted) surface?.setPointerCapture?.(e.pointerId)
      }
      void (async () => surface?.requestPointerLock?.())().catch(() => {})
    }
    const id = e.button === 0 && e.ctrlKey ? 'click:right' : clicks[e.button]
    if (id === undefined) return
    if (fromButton.get(e.button) !== id) letGo(e.button)
    fromButton.set(e.button, id)
    onClick(id, true)
    onUse()
  }
  function letGo(button: number) {
    const id = fromButton.get(button)
    fromButton.delete(button)
    // Control with a left click and a right click are the same input, and one can outlast the other.
    if (id !== undefined && ![...fromButton.values()].includes(id)) onClick(id, false)
  }
  const onUp = (event: Event): void => {
    const e = event as PointerEvent
    if (event.type === 'blur' || drag?.pointerId === e.pointerId) drag = undefined
    const cancelled = event.type === 'pointercancel' && e.pointerType === 'mouse'
    if (event.type === 'blur' || cancelled) for (const button of fromButton.keys()) letGo(button)
    else if (e.pointerType === 'mouse' && event.type !== 'lostpointercapture') letGo(e.button)
  }
  const onWheel = (event: Event): void => {
    const e = event as WheelEvent
    if (!takesWheel()) return
    e.preventDefault()
    const scale = pixels(e)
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
  const listeners = new AbortController()
  const options = { signal: listeners.signal, passive: false }
  owner?.addEventListener('pointerlockchange', change, options)
  for (const name of ['mousemove', 'pointermove']) surface?.addEventListener(name, move, options)
  for (const name of ['pointercancel', 'lostpointercapture']) surface?.addEventListener(name, onUp, options)
  surface?.addEventListener('pointerdown', onDown, options)
  surface?.addEventListener('wheel', onWheel, options)
  surface?.addEventListener('contextmenu', onMenu, options)
  env.events.addEventListener('pointerup', onUp, options)
  env.events.addEventListener('blur', onUp, options)
  const ways: Record<string, () => boolean> = {
    'scroll:up': () => y < -scrollPress,
    'scroll:down': () => y > scrollPress,
    'scroll:left': () => x < -scrollPress,
    'scroll:right': () => x > scrollPress,
    'pinch:in': () => pinch > scrollPress,
    'pinch:out': () => pinch < -scrollPress,
  }
  return {
    inPlay,
    nudge,
    amount(key: string, action: string, mouse: boolean): Vector | undefined {
      const gesture = amounts.get(key)
      const travel = mouse ? amounts.get(action) : undefined
      return gesture && travel ? [gesture[0] + travel[0], gesture[1] + travel[1]] : (gesture ?? travel)
    },
    scrolled: (id: string): boolean => ways[id]?.() === true,
    scroll(stickAxis: 'horizontal' | 'vertical' | undefined): Vector | undefined {
      if (stickAxis === 'horizontal') return Math.abs(x) > scrollPress ? [share(x), 0] : undefined
      if (stickAxis === 'vertical') return Math.abs(y) > scrollPress ? [0, share(y)] : undefined
      return x === 0 && y === 0 ? undefined : [share(x), share(y)]
    },
    next(): void {
      amounts.clear()
      x = y = pinch = 0
    },
    stop(): void {
      inPlay(false)
      listeners.abort()
    },
  }
}
