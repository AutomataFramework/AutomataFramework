import type { PixelArtRequest } from './index.ts'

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
