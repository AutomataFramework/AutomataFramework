import { clamp } from '@automataframework/core'
import { type Spot, controlMeant } from '../touch-places/nearest.ts'
import { drawnBox, type Placed, type Box } from '../touch-places/places.ts'

/** The home quadrant belongs to the thumb except where a button is actually drawn. */
export function stickTakes([x, y]: [number, number], box: Box, home: Spot, controls: Spot[]): boolean {
  if (x < 0 || y < 0 || x >= box.width || y >= box.height) return false
  if (home.x < box.width / 2 !== x < box.width / 2) return false
  if (home.y < box.height / 2 !== y < box.height / 2) return false
  return (
    controlMeant(
      [x, y],
      controls.filter((control) => control !== home),
      true,
    ) === undefined
  )
}

export function stickPlace([x, y]: [number, number], radius: number, box: Box): [number, number] {
  return [clamp(x, radius, box.width - radius), clamp(y, radius, box.height - radius)]
}

/** The returning disc can still be over the previous quadrant during a screen rotation. */
export function stickHome(stick: Placed, box: Box): Spot {
  const { left, right, top, bottom } = drawnBox(stick, box)
  return { x: (left + right) / 2, y: (top + bottom) / 2, radius: (right - left) / 2 }
}

export function returnStick(stick: HTMLElement, from: { left: string; top: string }): void {
  const to = getComputedStyle(stick)
  if (!(Number.parseFloat(to.getPropertyValue('--mo')) >= 1)) return
  const frames = { left: [from.left, to.left], top: [from.top, to.top] }
  stick.animate(frames, { duration: 220, easing: 'cubic-bezier(0, 0, 0.58, 1)' })
}
