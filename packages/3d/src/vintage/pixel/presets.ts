import type { LookSettings } from '../../appearance/types.ts'

function filters(fit: 'whole' | 'sharp', snap: boolean): LookSettings['filters'] {
  return [
    { id: 'grade', name: 'grade', on: true, settings: { sharpness: 0 } },
    { id: 'pixel', name: 'pixel', on: true, settings: { fit, snap } },
    { id: 'palette', name: 'paletteSnap', on: true, settings: { palette: 'automata56' } },
  ]
}

/** Draws Vintage at 240 lines with whole pixels and snapped vertices. */
export const vintageLowPixel: Partial<LookSettings> = { gridLines: 240, filters: filters('whole', true) }

/** Draws Vintage at 480 lines with sharp fractional scaling. */
export const vintageHighPixel: Partial<LookSettings> = { gridLines: 480, filters: filters('sharp', false) }
