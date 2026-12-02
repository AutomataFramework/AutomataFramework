import type { Touch } from '@automataframework/core'

const clamp = (n: number): number => Math.max(-1, Math.min(1, n))

/**
 * Turns and zooms read from the canvas itself, which the controls file has no way to name (Command: each gesture
 * becomes the same `camera` or `zoom` stick the pad and keys push). A one-finger drag on the right half of the screen
 * and a mouse drag turn; a pinch and the mouse wheel zoom; a Mac trackpad's two-finger drag (a wheel with no Ctrl)
 * turns and its pinch (a wheel with Ctrl, as Safari and Chromium send it) zooms. The page's own zoom and scroll stop
 * on the canvas.
 */
export function readGestures(canvas: HTMLCanvasElement, touch: Touch, frame = requestAnimationFrame) {
  // Pixels of drag, and of wheel, that make a full push for one frame.
  const dragScale = 12
  const wheelScale = 20
  let turn: [number, number] = [0, 0]
  let zoom = 0
  let pushed = { camera: false, zoom: false }
  const drags = new Map<number, { x: number; y: number; turns: boolean }>()
  let pinch: number | null = null
  const spread = (): number => {
    const [a, b] = [...drags.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  function lift(event: PointerEvent): void {
    drags.delete(event.pointerId)
    pinch = drags.size === 2 ? spread() : null
  }

  canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect()
    // On a touch screen the left half is the stick's; a mouse turns from anywhere.
    const turns = event.pointerType === 'mouse' || event.clientX >= box.left + box.width / 2
    drags.set(event.pointerId, { x: event.clientX, y: event.clientY, turns })
    pinch = drags.size === 2 ? spread() : null
    // The canvas keeps hearing this pointer until it is let go, even off the canvas. A pointer the browser no longer
    // has (one made up by a script) cannot be captured; its moves still come to the canvas.
    try {
      canvas.setPointerCapture?.(event.pointerId)
    } catch {}
  })
  canvas.addEventListener('pointermove', (event) => {
    const drag = drags.get(event.pointerId)
    if (!drag) return
    // A mouse with no button held is not dragging, however its let-go was missed.
    if (event.pointerType === 'mouse' && event.buttons === 0) return lift(event)
    const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y]
    drag.x = event.clientX
    drag.y = event.clientY
    if (pinch !== null && drags.size === 2) {
      const now = spread()
      zoom += (pinch - now) / dragScale
      pinch = now
    } else if (drag.turns) {
      turn = [turn[0] + dx / dragScale, turn[1] + dy / dragScale]
    }
  })
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  canvas.addEventListener('lostpointercapture', lift)
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault()
      const lines = event.deltaMode === 1 ? 16 : 1
      const [dx, dy] = [event.deltaX * lines, event.deltaY * lines]
      // A mouse wheel moves only up and down, in big whole steps; a trackpad sends small moves both ways.
      const mouseWheel = dx === 0 && Math.abs(dy) >= 50 && Number.isInteger(dy)
      if (event.ctrlKey || mouseWheel) zoom += dy / (event.ctrlKey ? wheelScale / 4 : wheelScale * 5)
      else turn = [turn[0] + dx / wheelScale, turn[1] + dy / wheelScale]
    },
    { passive: false },
  )
  // Safari's own pinch would zoom the page.
  for (const name of ['gesturestart', 'gesturechange']) canvas.addEventListener(name, (event) => event.preventDefault())

  // Once a frame, what was dragged since the last becomes one push of the stick; still, the stick lets go.
  const tick = (): void => {
    const moving = turn[0] !== 0 || turn[1] !== 0
    if (moving) touch('camera', [clamp(turn[0]), clamp(turn[1])])
    else if (pushed.camera) touch('camera', false)
    if (zoom !== 0) touch('zoom', [0, clamp(zoom)])
    else if (pushed.zoom) touch('zoom', false)
    pushed = { camera: moving, zoom: zoom !== 0 }
    turn = [0, 0]
    zoom = 0
    frame(tick)
  }
  frame(tick)
}
