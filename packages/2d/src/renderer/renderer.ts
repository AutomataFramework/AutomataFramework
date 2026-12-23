import {
  type Renderer,
  type RendererKey,
  type SimulationView,
  type Stage,
  clamp,
  createStats,
  rendererShared,
} from '@automataframework/core'
import { type Drawn2D, positions2D } from './position.ts'
import type { Application, Sprite, Texture } from 'pixi.js'
import type { Rectangle, View } from './fit.ts'

export type Stage2D = Stage & { readonly kind: '2d' }
export type Pixi = typeof import('pixi.js')
export type Picture = { texture: Texture; width: number; ink: number; frame: number }

type Live = {
  pixi: Pixi
  positions: ReturnType<typeof positions2D>
  counter: ReturnType<typeof createStats>
  textures: Map<string, Texture>
  cells: Map<string, Texture[]>
  missing: Set<string>
  words: Map<string, Picture>
  disc?: Texture
  placeholder?: Texture
  copyEdge?(): void
  release?(): void
  app: Application
  width: number
  height: number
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

type Opened = Stage2D & { live: Live }

// The shared factory is synchronous. Only the module opens the device, before the first frame.
export const stage2D: RendererKey<Stage2D> = rendererShared<Stage2D>('stage2D', {
  create: () => ({ kind: '2d' }) as Stage2D,
  stop(stage) {
    const live = (stage as Opened).live
    live?.release?.()
    live?.app.destroy(false, { children: true })
  },
})

export function started(renderer: Renderer): Live {
  const live = (renderer?.shared(stage2D) as Opened | undefined)?.live
  if (!live) throw new Error('Drawing has not started. Add module2D().')
  return live
}

export async function startRenderer(
  renderer: Renderer,
  pixi: Pixi,
  options: { canvas: HTMLCanvasElement; width: number; height: number },
): Promise<Live> {
  const app = new pixi.Application()
  await app.init({
    canvas: options.canvas,
    width: options.width,
    height: options.height,
    background: '#101820',
    resolution: 1,
    antialias: false,
    autoStart: false,
    preference: 'webgpu',
  })
  const name = app.renderer.name === 'webgpu' ? 'webgpu' : 'webgl'
  const live: Live = {
    pixi,
    positions: positions2D(),
    counter: createStats(() => performance.now()),
    textures: new Map(),
    cells: new Map(),
    missing: new Set(),
    words: new Map(),
    app,
    width: options.width,
    height: options.height,
    view: { left: 0, top: 0, right: options.width, bottom: options.height },
    resized: `${options.width}x${options.height}@1`,
    pool: [],
    used: 0,
    top: 0,
    drawStart: 0,
    frame: 0,
    name,
  }
  Object.assign(renderer.shared(stage2D), { live })
  return live
}

/** `webgpu` or `webgl`: which renderer this game draws with. */
export const rendererName2D = (renderer: Renderer): 'webgpu' | 'webgl' => started(renderer).name

// Resized only when what it shows or how finely changes (Dirty Flag): resizing clears the canvas and its buffers.
function resizeTo(live: Live, width: number, height: number, resolution: number): void {
  const wanted = `${width}x${height}@${resolution}`
  if (live.resized === wanted) return
  live.resized = wanted
  live.app.renderer.resize(width, height, resolution)
}

// Steps of a quarter, never under 1 and never over 3.
const stepped = (wanted: number): number => clamp(Math.round(wanted * 4) / 4, 1, 3)

/**
 * Draws `drawn` of the game's pixels (more than its size where the screen has room) with 0, 0 still the top left of
 * the part always seen, and tells the game `view`. `wanted` is how many real screen pixels to draw for each of the
 * game's own, so a game shown bigger, or on a denser screen, is drawn finer instead of stretched blurry: in steps of a
 * quarter, never under 1 or over 3, so a slow phone is not asked for too many pixels. Left out, it stays.
 */
export function showArea(renderer: Renderer, drawn: Rectangle, view: View, wanted?: number): void {
  const live = started(renderer)
  live.view = { ...view }
  resizeTo(live, drawn.width, drawn.height, wanted === undefined ? live.app.renderer.resolution : stepped(wanted))
  live.app.stage.position.set(-drawn.left, -drawn.top)
}

/** The resolution now drawn at: real pixels for each of the game's own. */
export const resolution = (renderer: Renderer): number => started(renderer).app.renderer.resolution

/** The game's size in its own pixels, from `automata.json`: the part always seen, whole on every screen. */
export const screenSize = (renderer: Renderer): [number, number] => [started(renderer).width, started(renderer).height]

/**
 * What the screen shows of the game's world, in its own pixels: the part always seen is 0, 0 to `screenSize(renderer)`, and
 * where the screen has room `left` and `top` are under 0 and `right` and `bottom` past the size. For drawing only (a
 * background across all of it, a camera): a game's update never reads it, so a replay plays the same on every screen.
 */
export const view2D = (renderer: Renderer): View => ({ ...started(renderer).view })

/** The stage supplies this in game pixels after layout and every fit. */
export const setUncovered = (renderer: Renderer, view: View): void => {
  started(renderer).uncovered = view
}

/**
 * The biggest part of `view2D(renderer)` clear of standing HUD chips, Pause and on-screen controls.
 * Whole game pixels inside `view2D(renderer)`. Read only in draw so a replay plays the same on every screen.
 * Before layout or without a shell this is the full view. If no 44 by 44 CSS pixel space fits,
 * the shell returns the safe part of the picture even if something covers it.
 *
 * A temporary bar may overlap the rectangle. It shows for two seconds after its last change
 * and stays visible while its value is at or below 25%. The bar appearing alone does not move
 * the rectangle. Standing chips and slots still count when they resize while the bar is visible.
 * On touch, a game with `use` reserves its action row even with nothing in reach,
 * except when the row covers the corner controls.
 */
export const uncoveredView2D = (renderer: Renderer): View => {
  const live = started(renderer)
  return { ...(live.uncovered ?? live.view) }
}

/** The colour the canvas is cleared to, as `#rrggbb`. */
export const backgroundColor = (renderer: Renderer): string => started(renderer).app.renderer.background.color.toHex()

/** Starts the frame's draw calls over. The first prepare group owns this reset. */
export function beginFrame(renderer: Renderer, simulation?: SimulationView): void {
  const live = started(renderer)
  live.positions.begin(simulation)
  live.used = 0
  live.frame += 1
  live.drawStart = performance.now()
}

export const placeOf = (renderer: Renderer, thing: Drawn2D) =>
  started(renderer).positions.place(thing, renderer.tickProgress)

/** The frame number text uses to know which of its pictures this frame still needs. */
export const frameNumber = (renderer: Renderer): number => started(renderer).frame

/** Paints the background and throws away everything drawn so far this frame. */
export function clear2D(renderer: Renderer, color = '#101820'): void {
  const live = started(renderer)
  live.app.renderer.background.color = color
  live.used = 0
}

/**
 * The next sprite of the pool, shown and reset to the plain state every call starts from. A new one is made only when
 * a frame has more calls than any before it. Every sprite is centred on its position, so turning and flipping turn it
 * in place; callers add half a size to the corner they were given.
 */
export function nextSprite(renderer: Renderer): Sprite {
  const live = started(renderer)
  let sprite = live.pool[live.used]
  if (!sprite) {
    sprite = new live.pixi.Sprite()
    sprite.anchor.set(0.5)
    live.app.stage.addChild(sprite)
    live.pool.push(sprite)
  }
  live.used += 1
  if (live.used > live.top) live.top = live.used
  sprite.visible = true
  sprite.rotation = 0
  return sprite
}

/** Hides the sprites this frame did not use, and shows the frame. */
export function present(renderer: Renderer): void {
  const live = started(renderer)
  for (let i = live.used; i < live.top; i += 1) (live.pool[i] as Sprite).visible = false
  live.top = live.used
  const drawn = performance.now()
  live.counter.time('drawMs', drawn - live.drawStart)
  live.app.renderer.render(live.app.stage)
  live.counter.time('renderMs', performance.now() - drawn)
  live.counter.frameDone()
  live.copyEdge?.()
}

/**
 * How many sprites exist, and how many the last frame showed.
 * @public Read by the browser tests, which reach it through the page.
 */
export const poolStats = (renderer: Renderer): { size: number; shown: number } => ({
  size: started(renderer).pool.length,
  shown: started(renderer).used,
})
