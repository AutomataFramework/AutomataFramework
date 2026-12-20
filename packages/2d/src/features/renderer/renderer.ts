import { type Context, clamp, context } from '@automataframework/core'
import { Application, Sprite } from 'pixi.js'
import { frameCounter } from '../frame-count/frame-count.ts'
import type { Rectangle, View } from './fit.ts'

type Live = {
  app: Application
  width: number
  height: number
  /** The game's pixels the canvas covers: 0, 0 is the top left of the part always seen, so `left` may be under 0. */
  drawn: Rectangle
  /** What the game is told it may draw across (`view2D`): `drawn`, rounded out to whole pixels. */
  view: View
  uncovered?: View
  /** The size and resolution the renderer was last given, so that it is resized only when one changes. */
  resized: string
  /** Every sprite ever made, in call order. A frame uses the first `used` of them. */
  pool: Sprite[]
  used: number
  /** The most sprites shown since the last `present()`, so that only those are checked and hidden. */
  top: number
  drawStart: number
  frame: number
  /** Which of PixiJS's renderers runs: WebGPU where the browser has it, else WebGL. */
  name: 'webgpu' | 'webgl'
}
// Each running game has its own renderer and pool, kept in its context, so two games on one page draw apart.
const key = Symbol('2d renderer')

const started = (): Live => {
  const live = context().parts.get(key) as Live | undefined
  if (!live) throw new Error('Drawing has not started. Games start it with run(game).')
  return live
}

/**
 * Starts PixiJS on `canvas`, which is `width` by `height` of the game's own pixels; showing it bigger is CSS's job.
 * It belongs to `own`, the context that is provided when it is called unless another is named.
 */
export async function startRenderer(
  options: { canvas: HTMLCanvasElement; width: number; height: number; background?: string },
  own: Context = context(),
): Promise<void> {
  const app = new Application()
  await app.init({
    canvas: options.canvas,
    width: options.width,
    height: options.height,
    background: options.background ?? '#101820',
    resolution: 1,
    antialias: false,
    autoStart: false,
    preference: 'webgpu',
  })
  const name = app.renderer.name === 'webgpu' ? 'webgpu' : 'webgl'
  own.parts.set(key, {
    app,
    width: options.width,
    height: options.height,
    drawn: { left: 0, top: 0, width: options.width, height: options.height },
    view: { left: 0, top: 0, right: options.width, bottom: options.height },
    resized: `${options.width}x${options.height}@1`,
    pool: [],
    used: 0,
    top: 0,
    drawStart: 0,
    frame: 0,
    name,
  })
}

/** `webgpu` or `webgl`: which renderer this game draws with. */
export const rendererName2D = (): 'webgpu' | 'webgl' => started().name

// Resized only when what it shows or how finely changes (Dirty Flag): resizing clears the canvas and its buffers.
function resizeTo(l: Live, width: number, height: number, resolution: number): void {
  const wanted = `${width}x${height}@${resolution}`
  if (l.resized === wanted) return
  l.resized = wanted
  l.app.renderer.resize(width, height, resolution)
}

// Steps of a quarter, never under 1 and never over 3.
const stepped = (wanted: number): number => clamp(Math.round(wanted * 4) / 4, 1, 3)

/**
 * Draws `drawn` of the game's pixels (more than its size where the screen has room) with 0, 0 still the top left of
 * the part always seen, and tells the game `view`. `wanted` is how many real screen pixels to draw for each of the
 * game's own, so a game shown bigger, or on a denser screen, is drawn finer instead of stretched blurry: in steps of a
 * quarter, never under 1 or over 3, so a slow phone is not asked for too many pixels. Left out, it stays.
 */
export function showArea(drawn: Rectangle, view: View, wanted?: number): void {
  const l = started()
  l.drawn = { ...drawn }
  l.view = { ...view }
  resizeTo(l, drawn.width, drawn.height, wanted === undefined ? l.app.renderer.resolution : stepped(wanted))
  l.app.stage.position.set(-drawn.left, -drawn.top)
}

/** The resolution now drawn at: real pixels for each of the game's own. */
export const resolution = (): number => started().app.renderer.resolution

/** The game's size in its own pixels, from `automata.json`: the part always seen, whole on every screen. */
export const screenSize = (): [number, number] => [started().width, started().height]

/**
 * What the screen shows of the game's world, in its own pixels: the part always seen is 0, 0 to `screenSize()`, and
 * where the screen has room `left` and `top` are under 0 and `right` and `bottom` past the size. For drawing only (a
 * background across all of it, a camera): a game's update never reads it, so a replay plays the same on every screen.
 */
export const view2D = (): View => ({ ...started().view })

/** The stage supplies this in game pixels after layout and every fit. */
export const setUncovered = (view: View): void => {
  started().uncovered = view
}

/**
 * The biggest part of `view2D()` clear of standing HUD chips, Pause and on-screen controls.
 * Whole game pixels inside `view2D()`. Read only in draw so a replay plays the same on every screen.
 * Before layout or without a shell this is the full view. If no 44 by 44 CSS pixel space fits,
 * the shell returns the safe part of the picture even if something covers it.
 *
 * A temporary bar may overlap the rectangle. It shows for two seconds after its last change
 * and stays visible while its value is at or below 25%. The bar appearing alone does not move
 * the rectangle. Standing chips and slots still count when they resize while the bar is visible.
 * On touch, a game with `use` reserves its action row even with nothing in reach,
 * except when the row covers the corner controls.
 */
export const uncoveredView2D = (): View => {
  const live = started()
  return { ...(live.uncovered ?? live.view) }
}

/** The colour the canvas is cleared to, as `#rrggbb`. */
export const backgroundColor = (): string => started().app.renderer.background.color.toHex()

/** Starts the frame's draw calls over. Run does this before `game.draw`. */
export function beginFrame(): void {
  const l = started()
  l.used = 0
  l.frame += 1
  l.drawStart = performance.now()
}

/** The frame number text uses to know which of its pictures this frame still needs. */
export const frameNumber = (): number => started().frame

/** Paints the background and throws away everything drawn so far this frame. */
export function clear2D(color = '#101820'): void {
  const l = started()
  l.app.renderer.background.color = color
  l.used = 0
}

/**
 * The next sprite of the pool, shown and reset to the plain state every call starts from. A new one is made only when
 * a frame has more calls than any before it. Every sprite is centred on its position, so turning and flipping turn it
 * in place; callers add half a size to the corner they were given.
 */
export function nextSprite(): Sprite {
  const l = started()
  let sprite = l.pool[l.used]
  if (!sprite) {
    sprite = new Sprite()
    sprite.anchor.set(0.5)
    l.app.stage.addChild(sprite)
    l.pool.push(sprite)
  }
  l.used += 1
  if (l.used > l.top) l.top = l.used
  sprite.visible = true
  sprite.rotation = 0
  return sprite
}

/** Hides the sprites this frame did not use, and shows the frame. */
export function present(): void {
  const l = started()
  for (let i = l.used; i < l.top; i += 1) (l.pool[i] as Sprite).visible = false
  l.top = l.used
  const drawn = performance.now()
  frameCounter.time('drawMs', drawn - l.drawStart)
  l.app.renderer.render(l.app.stage)
  frameCounter.time('renderMs', performance.now() - drawn)
  frameCounter.frameDone()
}

/**
 * How many sprites exist, and how many the last frame showed.
 * @public Read by the browser tests, which reach it through the page.
 */
export const poolStats = (): { size: number; shown: number } => ({ size: started().pool.length, shown: started().used })
