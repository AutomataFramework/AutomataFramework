import { clamp, secondOrderState2D, stepSecondOrder2D } from '@automataframework/core'
import { responseFrames, settled, stickReturn } from '../lib/response.ts'
import { type Spot, controlMeant } from '../touch-layout/nearest.ts'
import { drawnBox, type Placed, type Box } from '../touch-layout/places.ts'

/** The home quadrant belongs to the thumb except where a button is actually drawn. */
export function stickTakes([x, y]: [number, number], box: Box, home: Spot, controls: Spot[]): boolean {
  if (x < 0 || y < 0 || x >= box.width || y >= box.height) return false
  if (home.x < box.width / 2 !== x < box.width / 2) return false
  if (home.y < box.height / 2 !== y < box.height / 2) return false
  const others = controls.filter((control) => control !== home)
  return controlMeant([x, y], others, true) === undefined
}

export function stickPlace([x, y]: [number, number], radius: number, box: Box): [number, number] {
  return [clamp(x, radius, box.width - radius), clamp(y, radius, box.height - radius)]
}

/** The returning disc can still be over the previous quadrant during a screen rotation. */
export function stickHome(stick: Placed, box: Box, standard?: HTMLElement): Spot {
  if (standard) {
    const style = getComputedStyle(standard)
    const radius = standard.offsetWidth / 2
    const inset = parseFloat(style.getPropertyValue('--pad')) + 2 + radius
    return { x: style.direction === 'rtl' ? box.width - inset : inset, y: box.height - inset, radius }
  }
  const { left, right, top, bottom } = drawnBox(stick, box)
  return { x: (left + right) / 2, y: (top + bottom) / 2, radius: (right - left) / 2 }
}

export function returnStick(stick: HTMLElement, from: [number, number]): () => void {
  const home = stick.ownerDocument.defaultView!.getComputedStyle(stick)
  const zero = { x: 0, y: 0 }
  let state = secondOrderState2D({ x: from[0] - parseFloat(home.left), y: from[1] - parseFloat(home.top) })
  // Svelte owns left/top and the sign above the controls owns translate.
  function draw() {
    const { value2D, velocity2D } = state
    stick.style.marginLeft = `${value2D.x}px`
    stick.style.marginTop = `${value2D.y}px`
    return settled(value2D.x, velocity2D.x) && settled(value2D.y, velocity2D.y)
  }
  const frames = responseFrames(
    stick,
    (seconds) => {
      state = stepSecondOrder2D(state, zero, stickReturn, seconds)
    },
    draw,
    () => {
      stick.style.marginLeft = ''
      stick.style.marginTop = ''
    },
  )
  draw()
  frames.start()
  return frames.stop
}
