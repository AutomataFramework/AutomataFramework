import type { Renderer } from '@automataframework/core'
import type { BackBuffer2D, Group2D } from '../composition/types.ts'
import { orderCards } from '../composition/order.ts'
import { nextSprite, started, spriteShader } from '../renderer/renderer.ts'

/**
 * The group occupies a single place in the surrounding plane's draw order.
 * @param renderer - Renderer for the current view.
 * @param group - Compositing and shader settings.
 * @param draw - Commands to composite together.
 */
export function drawGroup2D(renderer: Renderer, group: Group2D, draw: () => void): void {
  const { opacity = 1, margin = 0 } = group
  if (!(opacity >= 0 && opacity <= 1 && margin >= 0 && Number.isFinite(margin)))
    throw RangeError('Use opacity from 0 to 1 and a nonnegative margin.')
  const live = started(renderer)
  const { pool, used, background } = live
  const shader = group.shader ? spriteShader(live, group.shader, group.params, true) : undefined
  const children: typeof pool = []
  live.pool = children
  live.used = 0
  try {
    draw()
    children.length = live.used
    children.sort(orderCards)
  } finally {
    live.background = background
    live.pool = pool
    live.used = used
  }
  nextSprite(renderer, live.white, 0, 0, 1, 1, 0, 0xffffff, opacity, undefined, shader)
  pool[used]!.effect = { children, margin }
}

/**
 * Freeze the stage at this point. Later draws cannot change the texture a shader reads.
 * @param renderer - Renderer for the current view.
 * @param copy - Region to copy from the view.
 */
export function copyBackBuffer2D(renderer: Renderer, copy: BackBuffer2D = {}): void {
  if (copy.area) {
    const { left, top, width, height } = copy.area
    if (![left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0)
      throw RangeError('Use finite coordinates and positive, finite dimensions for the back-buffer area.')
  }
  const live = started(renderer)
  nextSprite(renderer, live.white, 0, 0, 1, 1, 0)
  live.pool[live.used - 1]!.effect = copy
}
