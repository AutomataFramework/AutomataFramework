/** Specifies palette and quality requirements for pixel art. */
export type PixelArtRequest = {
  /** The most colours in the result, not counting clear. */
  readonly maxColours: number
  /** `#rrggbb` for each colour. Every pixel becomes its nearest one. */
  readonly palette?: readonly string[]
  /**
   * The size of one drawn pixel, when it is known. `cleanPixelArt` finds it by itself when it is absent.
   * For `checkPixelArt` it is the size that the raw picture had, and 1 says that the file is right as it is.
   */
  readonly cell?: number
}

export function validateRequest(request: PixelArtRequest) {
  if (!Number.isSafeInteger(request.maxColours) || request.maxColours < 1)
    throw Error('Use a positive whole number for maxColours.')
  if (request.cell !== undefined && (!Number.isFinite(request.cell) || request.cell < 1))
    throw Error('Use a cell size of at least 1.')
  if (
    request.palette !== undefined &&
    (!Array.isArray(request.palette) ||
      !request.palette.length ||
      request.palette.some((value) => typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)))
  )
    throw Error('List palette colours as #rrggbb.')
}
