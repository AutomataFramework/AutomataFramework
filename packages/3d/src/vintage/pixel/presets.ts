import type { LookSettings } from '../../appearance/types.ts'

function filters(fit: 'nearest' | 'whole' | 'sharp', snap: boolean): LookSettings['filters'] {
  return [
    { id: 'grade', name: 'grade', on: true, settings: { sharpness: 0 } },
    { id: 'pixel', name: 'pixel', on: true, settings: { fit, snap } },
    { id: 'palette', name: 'paletteSnap', on: true, settings: { palette: 'automata56' } },
  ]
}

/** Fills the screen with point-filtered 240-line Vintage, snapped vertices and the automata56 palette. */
export const vintageLowPixel: Partial<LookSettings> = { gridLines: 240, filters: filters('nearest', true) }

/** Fills the screen with point-filtered 480-line Vintage and the automata56 palette without snapping vertices. */
export const vintageHighPixel: Partial<LookSettings> = { gridLines: 480, filters: filters('nearest', false) }
