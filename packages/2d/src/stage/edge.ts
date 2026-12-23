import type { Rectangle } from '../renderer/fit.ts'

/** The few parts of a 2D canvas the fill uses, so a test can hand it a fake. */
export type FillCanvas = {
  width: number
  height: number
  getContext(kind: '2d'): Pick<CanvasRenderingContext2D, 'drawImage' | 'getImageData' | 'fillRect' | 'fillStyle'> | null
}

// The copy is this many pixels across: small, since it is shown soft, and cheap to draw again.
const copyWidth = 64
// Drawn again at most this often, in milliseconds (4 times a second).
const pace = 250

/**
 * Edge fill (step 10c): where a game does not grow, the room around it is a small copy of its own picture, shown soft
 * and darker behind it, never black and never the game stretched. `copy` is called in the same task as the frame, the
 * one moment a WebGL or WebGPU canvas can be read; a canvas that still reads back clear, or cannot be read at all, leaves
 * the game's background colour instead.
 */
export function edgeFill2D(
  fill: FillCanvas,
  source: CanvasImageSource & { width: number; height: number },
  background: () => string,
  now: () => number = () => performance.now(),
) {
  let last = Number.NEGATIVE_INFINITY
  return {
    copy(): void {
      if (now() - last < pace) return
      last = now()
      const height = Math.max(1, Math.round((copyWidth * source.height) / source.width))
      if (fill.width !== copyWidth) fill.width = copyWidth
      if (fill.height !== height) fill.height = height
      const g = fill.getContext('2d')
      if (!g) return
      let read = false
      try {
        g.drawImage(source, 0, 0, copyWidth, height)
        read = g.getImageData(0, 0, copyWidth, height).data.some((value, at) => at % 4 === 3 && value > 0)
      } catch {
        read = false
      }
      if (read) return
      g.fillStyle = background()
      g.fillRect(0, 0, copyWidth, height)
    },
  }
}

/**
 * Where a picture of `shape` is shown so that it covers `box`, one scale both ways, centred, and `bleed` px past
 * every edge so a blur does not fade to the page behind it.
 */
export function coverOf(
  box: { width: number; height: number },
  shape: { width: number; height: number },
  bleed: number,
): Rectangle {
  const scale = Math.max((box.width + 2 * bleed) / shape.width, (box.height + 2 * bleed) / shape.height)
  const width = shape.width * scale
  const height = shape.height * scale
  return { left: (box.width - width) / 2, top: (box.height - height) / 2, width, height }
}
