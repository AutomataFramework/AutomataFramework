import { type Game, type OpenStage, type Stage, type State, context, drawFrame, provide } from '@automataframework/core'
import { frameCounter } from '../frame-count/frame-count.ts'
import { type Rectangle, type Shown, insideView, viewOf } from '../renderer/fit.ts'
import {
  backgroundColor,
  beginFrame,
  present,
  rendererName2D,
  resolution,
  setUncovered,
  showArea,
  startRenderer,
  uncoveredView2D,
} from '../renderer/renderer.ts'
import { loadTextures } from '../sprites/sprites.ts'
import { coverOf, edgeFill2D } from './edge.ts'

// How soft the edge fill is: its blur, and how far past the box it runs so the blur does not fade to black.
const blur = 12
const px = (value: number): string => `${value}px`
const place = (element: HTMLElement, at: Rectangle): void => {
  Object.assign(element.style, { left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height) })
}

/**
 * The game's canvas: PixiJS started at the size `automata.json` says, its pictures loaded, and a way to show it in a
 * box (`fit`): the part always seen whole and as big as it can be, and along each way the game `grows` (its
 * `automata.json`), the rest of the box filled with more of its world; along a way that does not, a soft copy of its
 * picture. `run` and the shell both draw through this, so a game looks the same with or without a shell.
 */
export async function openStage2D(options: Parameters<OpenStage>[0]) {
  // The game this stage is for: the context provided now, held on to across the waits below.
  const own = context()
  const size = options.manifest.size
  const [width, height] = size
  const grows = options.manifest.grows ?? 'both'
  const canvas = options.canvas ?? Object.assign(document.createElement('canvas'), { width, height })
  if (!options.canvas) {
    options.parent.append(canvas)
    canvas.style.position = 'absolute'
  }
  canvas.style.touchAction = 'none'
  canvas.style.imageRendering = options.pixelArt ? 'pixelated' : 'auto'
  await startRenderer({ canvas, width, height }, own)
  await loadTextures(
    options.manifest.assets.filter((asset) => asset.kind === 'image'),
    options.read,
    own,
  )
  let shown: Shown = {
    scale: 1,
    canvas: { left: 0, top: 0, width, height },
    origin: [0, 0],
    view: { left: 0, top: 0, right: width, bottom: height },
  }
  // The game's pixels the canvas covers.
  let drawn: Rectangle = { left: 0, top: 0, width, height }
  let box: [number, number, Rectangle | undefined] | undefined
  let clearBox: Rectangle | undefined
  const updateUncovered = (): void => provide(own, () => setUncovered(insideView(shown, clearBox)))
  let cap = Number.POSITIVE_INFINITY
  // Made only the first time a way that does not grow leaves room (Strategy: more world, or this copy, per way).
  let edge: { element: HTMLCanvasElement; copy(): void } | undefined
  const showEdge = (boxWidth: number, boxHeight: number): void => {
    const { canvas: at } = shown
    const room =
      at.left > 0.5 || at.top > 0.5 || at.left + at.width < boxWidth - 0.5 || at.top + at.height < boxHeight - 0.5
    if (!room && !edge) return
    if (!edge) {
      const element = document.createElement('canvas')
      element.style.cssText = `position:absolute;pointer-events:none;filter:blur(${blur}px) brightness(70%)`
      canvas.before(element)
      edge = { element, ...edgeFill2D(element, canvas, () => provide(own, backgroundColor)) }
    }
    edge.element.hidden = !room
    place(edge.element, coverOf({ width: boxWidth, height: boxHeight }, at, 2 * blur))
  }
  const fit = (boxWidth: number, boxHeight: number, keep?: Rectangle): void => {
    box = [boxWidth, boxHeight, keep]
    shown = viewOf({
      box: { width: boxWidth, height: boxHeight },
      keep: keep ?? { left: 0, top: 0, width: boxWidth, height: boxHeight },
      size,
      grows,
      wholeSteps: options.pixelArt,
    })
    const { scale, canvas: at, origin } = shown
    if (options.canvas) Object.assign(canvas.style, { width: px(at.width), height: px(at.height) })
    else place(canvas, at)
    drawn = {
      left: (at.left - origin[0]) / scale,
      top: (at.top - origin[1]) / scale,
      width: at.width / scale,
      height: at.height / scale,
    }
    // Pixel art stays at its own size and is grown by whole numbers, which keeps it sharp. Anything else is drawn
    // at the size it is shown, on this screen's own pixel grid (or fewer pixels, under the graphics setting's cap).
    const wanted = options.pixelArt ? undefined : scale * Math.min(cap, globalThis.devicePixelRatio || 1)
    provide(own, () => showArea(drawn, shown.view, wanted))
    updateUncovered()
    showEdge(boxWidth, boxHeight)
  }
  return {
    canvas,
    stats: () => provide(own, frameCounter.stats),
    rendererName: () => provide(own, rendererName2D),
    toPage({ x, y }: Parameters<Stage['toPage']>[0]) {
      const { canvas: at, view, scale } = shown
      const parent = options.parent.getBoundingClientRect()
      return {
        x: parent.left + at.left + (x - view.left) * scale,
        y: parent.top + at.top + (y - view.top) * scale,
        visible: true,
      }
    },
    background: () => provide(own, backgroundColor),
    /**
     * Shows the game in a box of this size: the part always seen whole inside `keep` (the whole box when left out)
     * and as big as it fits, the rest of the box filled as the game grows.
     */
    fit,
    /** How the game is shown now: its scale, the canvas's box and its 0, 0 in the box's pixels, and the view. */
    view: () => ({ ...structuredClone(shown), uncovered: provide(own, uncoveredView2D) }),
    /** The shell's clear rectangle in the same box pixels as fit's keep. Omit to restore the full view. */
    uncovered(next?: Rectangle): void {
      clearBox = next && { ...next }
      updateUncovered()
    },
    /**
     * The part always seen, in the canvas's own pixels (its `width` and `height`), so `drawImage(canvas, left, top,
     * width, height, ...)` copies just that part: a save's picture looks the same from every screen.
     */
    seen(): Rectangle {
      const { scale, canvas: at, origin } = shown
      const across = canvas.width / at.width
      const down = canvas.height / at.height
      return {
        left: (origin[0] - at.left) * across,
        top: (origin[1] - at.top) * down,
        width: width * scale * across,
        height: height * scale * down,
      }
    },
    /** Real screen pixels drawn for each of the game's own. */
    resolution: (): number => provide(own, resolution),
    /** Draws at most `cap` device pixels per screen point (the graphics setting); pixel art is unchanged. */
    limitPixelRatio(next: number): void {
      cap = next
      if (box) fit(...box)
    },
    /** One frame: clears the draw calls, runs the game's `draw` and its `draw` group, shows the picture. */
    draw<GameState>(game: Game<GameState>, state: State<GameState>): void {
      provide(own, () => {
        beginFrame()
        drawFrame(game, state)
        present()
      })
      if (edge && !edge.element.hidden) edge.copy()
    },
    /** Where in the game's own pixels a point on the page is: outside the part always seen too (under 0, or past). */
    pointAt(x: number, y: number): [number, number] {
      const at = canvas.getBoundingClientRect()
      return [
        drawn.left + ((x - at.left) * drawn.width) / at.width,
        drawn.top + ((y - at.top) * drawn.height) / at.height,
      ]
    },
    /** Notes how long the game's update took this frame, for `frameStats()`. */
    timeUpdate: (ms: number): void => provide(own, () => frameCounter.time('updateMs', ms)),
  }
}
