import { length2D, type Controls } from '@automataframework/core'

export type TouchLook = NonNullable<Controls['touchLook']> & {
  nudge(action: string, amount: [number, number]): void
  touch(action: string, down: boolean): void
}

export function watchDrag(
  canvas: HTMLCanvasElement,
  look: TouchLook,
  now = () => performance.now(),
  options?: AddEventListenerOptions,
) {
  type Point = { clientX: number; clientY: number }
  const distance = (a: Point, b: Point) => length2D({ x: a.clientX - b.clientX, y: a.clientY - b.clientY })
  let finger: { start: PointerEvent; last: PointerEvent; time: number; dragged: boolean } | undefined
  let tap: { point: Point; time: number } | undefined
  function clear() {
    finger = tap = undefined
  }
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (finger || event.pointerType !== 'touch' || event.defaultPrevented) return
      finger = { start: event, last: event, time: now(), dragged: false }
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!finger || event.pointerId !== finger.start.pointerId) return
      if (event.defaultPrevented) return clear()
      const { last } = finger
      look.nudge(look.drag, [(event.clientX - last.clientX) / 100, (event.clientY - last.clientY) / 100])
      finger.last = event
      if (distance(event, finger.start) > 24) finger.dragged = true
    },
    options,
  )
  window.addEventListener(
    'pointerup',
    (event) => {
      if (!finger || event.pointerId !== finger.start.pointerId) return
      const { start, time, dragged } = finger
      finger = undefined
      if (event.defaultPrevented || dragged || distance(start, event) > 24 || now() - time >= 200) return clear()
      if (tap && time - tap.time <= 300 && distance(start, tap.point) <= 24) {
        look.touch(look.doubleTap, true)
        look.touch(look.doubleTap, false)
        clear()
      } else tap = { point: start, time }
    },
    options,
  )
  window.addEventListener(
    'pointercancel',
    (event) => {
      if (event.pointerId === finger?.start.pointerId) clear()
    },
    options,
  )
  window.addEventListener('blur', clear, options)
}
