/** The size of a save's picture, in pixels: small enough to keep in every save, big enough to tell saves apart. */
export const pictureSize = { width: 160, height: 90 } as const

type Source = { width: number; height: number }
type Target = {
  width: number
  height: number
  getContext(kind: '2d'): {
    drawImage(
      source: never,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      x: number,
      y: number,
      w: number,
      h: number,
    ): void
    getImageData(x: number, y: number, w: number, h: number): { data: ArrayLike<number> }
  } | null
  toDataURL(type: string, quality: number): string
}

/** The part of a `width` by `height` picture that covers 16 by 9 once scaled, centred: what a save's picture shows. */
export function coverPart(width: number, height: number): { x: number; y: number; width: number; height: number } {
  const scale = Math.max(pictureSize.width / width, pictureSize.height / height)
  const part = { width: pictureSize.width / scale, height: pictureSize.height / scale }
  return { x: (width - part.width) / 2, y: (height - part.height) / 2, ...part }
}

type Part = { left: number; top: number; width: number; height: number }

/**
 * A picture of the game as it is now, for a save: `draw` puts the current frame on `source`, which is copied at once,
 * in the same task (a WebGL or WebGPU canvas may be cleared once the page shows it), into a 160 by 90 JPEG data URL.
 * Only `part` of the source is copied: the part always seen (step 10c), so a save looks the same from every screen.
 * Undefined when the canvas cannot be read: reading throws, or it reads back fully clear.
 */
export function takePicture(
  source: Source,
  draw: () => void,
  make: () => Target = () => document.createElement('canvas') as unknown as Target,
  part: Part = { left: 0, top: 0, width: source.width, height: source.height },
): string | undefined {
  try {
    draw()
    const target = make()
    target.width = pictureSize.width
    target.height = pictureSize.height
    const paint = target.getContext('2d')
    if (!paint) return undefined
    const cover = coverPart(part.width, part.height)
    const [x, y] = [part.left + cover.x, part.top + cover.y]
    paint.drawImage(source as never, x, y, cover.width, cover.height, 0, 0, target.width, target.height)
    const { data } = paint.getImageData(0, 0, target.width, target.height)
    let seen = false
    for (let at = 3; at < data.length && !seen; at += 4) seen = (data[at] ?? 0) > 0
    return seen ? target.toDataURL('image/jpeg', 0.8) : undefined
  } catch {
    return undefined
  }
}
