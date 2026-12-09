import { type Game, type Manifest, type State, context, drawFrame, provide } from '@automataframework/core'
import { noteDrawnPlaces2D } from '../draw/draw.ts'
import { frameCounter } from '../frame-count/frame-count.ts'
import { fitScale } from '../renderer/fit.ts'
import { beginFrame, present, setResolution, startRenderer } from '../renderer/renderer.ts'
import { loadTextures } from '../sprites/sprites.ts'

/**
 * The game's canvas: PixiJS started at the size `automata.json` says, its pictures loaded, and a way to show it as big as
 * a box lets it be. `run` and the shell both draw through this, so a game looks the same with or without a shell.
 */
export async function openStage2D(options: {
  manifest: Manifest
  /** Pixel art grows by whole numbers and stays sharp. */
  pixelArt: boolean
  /** Where the canvas goes. The caller sizes the box with `fit`. */
  parent: HTMLElement
  canvas?: HTMLCanvasElement
  read(path: string): Promise<Blob>
}) {
  // The game this stage is for: the context provided now, held on to across the waits below.
  const own = context()
  const [width, height] = options.manifest.size
  const canvas = options.canvas ?? Object.assign(document.createElement('canvas'), { width, height })
  if (!options.canvas) options.parent.append(canvas)
  canvas.style.touchAction = 'none'
  canvas.style.imageRendering = options.pixelArt ? 'pixelated' : 'auto'
  await startRenderer({ canvas, width, height }, own)
  await loadTextures(
    options.manifest.assets.filter((asset) => asset.kind === 'image'),
    options.read,
    own,
  )
  // Where each thing was a tick ago, for smooth drawing; for as long as the stage is open.
  noteDrawnPlaces2D(own)
  let box: [number, number] | undefined
  let cap = Number.POSITIVE_INFINITY
  const fit = (boxWidth: number, boxHeight: number): void => {
    box = [boxWidth, boxHeight]
    const scale = fitScale(boxWidth, boxHeight, width, height, options.pixelArt)
    canvas.style.width = `${width * scale}px`
    canvas.style.height = `${height * scale}px`
    // Pixel art stays at its own size and is grown by whole numbers, which keeps it sharp. Anything else is drawn
    // at the size it is shown, on this screen's own pixel grid (or fewer pixels, under the graphics setting's cap).
    if (!options.pixelArt) provide(own, () => setResolution(scale * Math.min(cap, globalThis.devicePixelRatio || 1)))
  }
  return {
    canvas,
    /** Shows the canvas as big as a box of this size lets it be, keeping its shape. */
    fit,
    /** Draws at most `cap` device pixels per screen point (the graphics setting); pixel art is unchanged. */
    limitPixelRatio(next: number): void {
      cap = next
      if (box) fit(...box)
    },
    /**
     * One frame: clears the draw calls, runs the game's `draw` and its `draw` group, shows the picture. `share` is how
     * far along the next step the frame is (the loop's); moving things are drawn that far between ticks. A still
     * picture is drawn at 1, the newest tick.
     */
    draw<GameState>(game: Game<GameState>, state: State<GameState>, share = 1): void {
      provide(own, () => {
        beginFrame()
        drawFrame(game, state, share)
        present()
      })
    },
    /** Where in the canvas, in the game's own pixels, a point on the page is. */
    pointAt(x: number, y: number): [number, number] {
      const shown = canvas.getBoundingClientRect()
      return [((x - shown.left) * width) / shown.width, ((y - shown.top) * height) / shown.height]
    },
    /** Notes how long the game's update took this frame, for `frameStats()`. */
    timeUpdate: (ms: number): void => provide(own, () => frameCounter.time('updateMs', ms)),
  }
}
