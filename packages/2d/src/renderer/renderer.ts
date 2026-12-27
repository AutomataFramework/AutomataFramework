import {
  pickViews,
  type Renderer,
  type SimulationView,
  type Vector2D,
  type Vector3D,
  type QuadOptions,
  type RendererKey,
  type Stage,
  clamp,
  createStats,
  rendererShared,
} from '@automataframework/core'
import { palette, paintOf } from './color.ts'
import type { Quad } from '@automataframework/core/render'
import { white, type Picture } from './pictures.ts'
import type { openCards } from './cards.ts'
import type { Rectangle, View } from './fit.ts'
import { gameArea, gameView, sortLayers, type PictureView } from '../camera/projection.ts'
import type { Placed } from '../objects/resolve.ts'
import type { Camera2D } from '../scene/cameras.ts'

/** Converts positions between the 2D stage and 3D world. */
export type Stage2D = Stage & {
  readonly kind: '2d'
  readonly pixelsPerUnit: number
  stageToWorld(position2D: Vector2D, depth?: number): Vector3D
  worldToStage(position3D: Vector3D): Vector2D
}
/** @internal */
export type Word = { texture: Picture; ink: number; frame: number }

type Live = {
  shading?: import('@automataframework/core').Shading
  lights: import('@automataframework/core').CardFrame2D['lights']
  occluders?: import('@automataframework/core').CardFrame2D['occluders']
  composed?: boolean
  warned?: boolean
  palette: ReturnType<typeof palette>
  paper?: CanvasRenderingContext2D
  now: () => number
  cards: Awaited<ReturnType<typeof openCards>>
  white: Picture
  area: Rectangle
  resolution: number
  background: number
  counter: ReturnType<typeof createStats>
  shaders: Map<string, (params: QuadOptions['params'], group?: boolean) => Quad['shader']>
  textures: Map<string, Picture>
  cells: Map<string, Picture[]>
  missing: Set<string>
  words: Map<string, Word>
  disc?: Picture
  placeholder?: Picture
  pixelArt: boolean
  planes: ReturnType<typeof sortLayers>
  layer: Quad['layer']
  camera?: Camera2D | undefined
  content?: SimulationView['content']
  drawScene?(simulation: SimulationView, objects: Placed[], tilemaps?: readonly string[]): void
  drawn?(item: Placed, first: number): void
  beforePresent?(game: PictureView): PictureView
  copyEdge?(): void
  release?(): void
  width: number
  height: number
  view: View
  uncovered?: View
  /** The size and resolution the renderer was last given, so that it is resized only when one changes. */
  resized: string
  grid: { width: number; height: number }
  /** Every sprite ever made, in call order. A frame uses the first `used` of them. */
  pool: import('../composition/order.ts').Card[]
  used: number
  drawStart: number
  frame: number
  name: 'webgpu' | 'webgl'
}

type Opened = Stage2D & { live: Live }

// The shared factory is synchronous. Only the module opens the device, before the first frame.
/** Locates the renderer's shared 2D stage. */
export const stage2D: RendererKey<Stage2D> = rendererShared<Stage2D>('stage2D', {
  create: () => ({ kind: '2d' }) as Stage2D,
  shutdown(stage) {
    const live = (stage as Opened).live
    if (!live) return
    for (const word of live.words.values()) word.texture.atlas.destroy()
    live.words.clear()
    delete live.content
    delete live.camera
    live.layer = undefined
    live.planes = sortLayers()
    live.pool.length = live.used = 0
    live.cards.shutdown()
  },
  stop(stage) {
    const live = (stage as Opened).live
    live?.release?.()
    live?.cards.destroy()
  },
})

/** @internal */
export function spriteShader(live: Live, id: string, params: QuadOptions['params'], group = false) {
  const shader = live.shaders.get(id)
  if (shader) return shader(params, group)
  if (group || !live.composed) throw Error('Missing sprite shader "' + id + '".')
}

/** @internal */
export function started(renderer: Renderer): Live {
  const live = (renderer?.shared(stage2D) as Opened | undefined)?.live
  if (!live) throw new Error('Drawing has not started. Add module2D().')
  return live
}

/** @internal */
export async function startRenderer(
  renderer: Renderer,
  options: { canvas: HTMLCanvasElement; width: number; height: number; pixelArt: boolean },
): Promise<Live> {
  const { openCards } = await import('./cards.ts')
  const cards = await openCards(options.canvas)
  cards.owner.renderer.setSize(options.width, options.height, false)
  const live: Live = {
    cards,
    lights: [],
    planes: sortLayers(),
    layer: undefined,
    pixelArt: options.pixelArt,
    name: cards.owner.gpu.api === 'webgpu' ? 'webgpu' : 'webgl',
    area: { left: 0, top: 0, width: options.width, height: options.height },
    resolution: 1,
    grid: { width: options.width, height: options.height },
    background: 0x101820,
    white: white(cards.owner),
    palette: palette(),
    now: renderer.now ?? (() => renderer.milliseconds),
    counter: createStats(renderer.now ?? (() => renderer.milliseconds)),
    shaders: new Map(),
    textures: new Map(),
    cells: new Map(),
    missing: new Set(),
    words: new Map(),
    width: options.width,
    height: options.height,
    view: { left: 0, top: 0, right: options.width, bottom: options.height },
    resized: `${options.width}x${options.height}@1`,
    pool: [],
    used: 0,
    drawStart: 0,
    frame: 0,
  }
  Object.assign(renderer.shared(stage2D), { live })
  return live
}

/**
 * `webgpu` or `webgl`: which renderer this game draws with.
 * @param renderer - Renderer for the current view.
 */
export const rendererName2D = (renderer: Renderer): 'webgpu' | 'webgl' => started(renderer).name

// Resized only when what it shows or how finely changes (Dirty Flag): resizing clears the canvas and its buffers.
function resizeTo(live: Live, width: number, height: number, resolution: number): void {
  const wanted = `${width}x${height}@${resolution}`
  if (live.resized === wanted) return
  live.resized = wanted
  live.resolution = resolution
  live.grid = { width: Math.round(width * resolution), height: Math.round(height * resolution) }
  live.cards.owner.renderer.setSize(live.grid.width, live.grid.height, false)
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
  resizeTo(live, drawn.width, drawn.height, wanted === undefined ? live.resolution : stepped(wanted))
  live.area = drawn
}

/** The resolution now drawn at: real pixels for each of the game's own. */
export const resolution = (renderer: Renderer): number => started(renderer).resolution

/**
 * The game's size in its own pixels, from `automata.json`: the part always seen, whole on every screen.
 * @param renderer - Renderer for the current view.
 */
export const screenSize = (renderer: Renderer): [number, number] => [started(renderer).width, started(renderer).height]

/** Read the visible bounds on the player's plane, including extra space beyond the game's design size.
 * @param renderer - Current frame renderer, for drawing only so replays stay independent of screen size.
 * @example `view2D(renderer)`
 */
export const view2D = (renderer: Renderer): View => {
  const live = started(renderer)
  return visible(live, live.view)
}

function visible(live: Live, box: View): View {
  if (!live.camera) return { ...box }
  const area = gameArea(live)
  const { zoom } = live.camera
  const x = (value: number) => area.left + (value - live.area.left) / zoom
  const y = (value: number) => area.top + (value - live.area.top) / zoom
  return { left: x(box.left), top: y(box.top), right: x(box.right), bottom: y(box.bottom) }
}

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
 * @param renderer - Renderer for the current view.
 */
export const uncoveredView2D = (renderer: Renderer): View => {
  const live = started(renderer)
  return visible(live, live.uncovered ?? live.view)
}

/** The colour the canvas is cleared to, as `#rrggbb`. */
export const backgroundColor = (renderer: Renderer): string =>
  '#' + started(renderer).background.toString(16).padStart(6, '0')

/** Starts the frame's draw calls over. The first prepare group owns this reset. */
export function beginFrame(renderer: Renderer): void {
  const live = started(renderer)
  live.used = 0
  live.frame += 1
  live.drawStart = live.now()
}

/** The frame number text uses to know which of its pictures this frame still needs. */
export const frameNumber = (renderer: Renderer): number => started(renderer).frame

/** Discard earlier draws in this frame and paint the background.
 * @param renderer - Current frame renderer.
 * @param color - Background colour.
 * @example `clear2D(renderer, '#101820')`
 */
export function clear2D(renderer: Renderer, color = '#101820'): void {
  const live = started(renderer)
  live.background = paintOf(color, live.palette).tint
  live.used = 0
}

/** @internal */
export function nextSprite(
  renderer: Renderer,
  picture: Picture,
  x: number,
  y: number,
  scaleX: number,
  scaleY: number,
  rotation: number,
  tint = 0xffffff,
  alpha = 1,
  options?: QuadOptions,
  shader?: Quad['shader'],
): void {
  const live = started(renderer)
  if (!live.composed && !live.warned && renderer.development && (options?.shading ?? live.shading) === 'lit') {
    live.warned = true
    console.warn('Drawing a lit sprite unlit. Add module3D with a look to light the stage.')
  }
  const index = live.used++
  const sprite = live.pool[index]
  const { order = 0, cutout = 0 } = options ?? {}
  if (!sprite)
    live.pool.push({
      options,
      layer: live.layer,
      picture,
      x,
      y,
      scaleX,
      scaleY,
      rotation,
      tint,
      alpha,
      order,
      cutout,
      shader,
    })
  else {
    delete sprite.entity
    delete sprite.effect
    sprite.options = options
    sprite.layer = live.layer
    sprite.picture = picture
    sprite.x = x
    sprite.y = y
    sprite.scaleX = scaleX
    sprite.scaleY = scaleY
    sprite.rotation = rotation
    sprite.tint = tint
    sprite.alpha = alpha
    sprite.order = order
    sprite.cutout = cutout
    sprite.shader = shader
  }
}

export function present(renderer: Renderer): void {
  const live = started(renderer)
  if (live.composed) return
  const drawn = live.now()
  live.counter.time('drawMs', drawn - live.drawStart)
  const { width, height } = live.cards.owner.renderer.domElement
  const game = gameView(live)
  const view = live.beforePresent?.(game) ?? game
  const picks = pickViews(renderer)
  picks.canvas = renderer.shared(stage2D).canvas
  picks.main.view = live.cards.pick(live.pool, live.used, view, live.grid ?? { width, height })
  live.cards.draw(
    live.pool,
    live.used,
    view,
    live.background,
    { width, height, milliseconds: renderer.milliseconds, tick: live.frame, tickProgress: renderer.tickProgress },
    renderer,
    live.grid,
  )
  live.counter.time('renderMs', live.now() - drawn)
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

/** Draw on a named plane and restore the previous plane afterwards.
 * @param renderer - Current frame renderer.
 * @param plane - Layer name in the scene.
 * @param draw - Drawing commands for this layer.
 * @example `drawOnPlane2D(renderer, 'road', () => drawSprite2D(renderer, 'coin', coin))`
 */
export function drawOnPlane2D(renderer: Renderer, plane: string, draw: () => void): void {
  const live = started(renderer)
  const next = live.planes.layers.get(plane)
  if (!next) throw Error('No plane "' + plane + '" in this scene.')
  const before = live.layer
  live.layer = next
  try {
    draw()
  } finally {
    live.layer = before
  }
}
