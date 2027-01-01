import type { ShaderContext } from '@automataframework/core/render'
import { filmLayout } from '../shared/layout.ts'
import { matrixAt, rows, type Rows } from '../shared/records.ts'
import { filmSharpness } from '../shared/slots.ts'

export const filmSlots = (film: Rows) => ({
  get exposure() {
    return film(filmLayout.exposure.index).x
  },
  get sharpness() {
    return filmSharpness(film)
  },
  get projection() {
    return matrixAt(film, filmLayout.projection.index)
  },
  get time() {
    return film(filmLayout.lens.index).y
  },
  get hasFixedExposure() {
    return film(filmLayout.lens.index).w
  },
  get fogColour() {
    return film(filmLayout.fog.index).rgb
  },
  get fogDensity() {
    return film(filmLayout.fog.index).w
  },
  get fogFalloff() {
    return film(filmLayout.viewport.index).x
  },
  get hasPreviousFrame() {
    return film(filmLayout.viewport.index).y
  },
  get eye() {
    return film(filmLayout.eye.index).xyz
  },
  get waterHeight() {
    return film(filmLayout.eye.index).w
  },
  get waterBounds() {
    return film(filmLayout.waterBounds.index)
  },
  get waterFlow() {
    return film(filmLayout.water.index).xy
  },
  get waterDepth() {
    return film(filmLayout.water.index).z
  },
  get hasWater() {
    return film(filmLayout.water.index).w
  },
  get jitter() {
    return film(filmLayout.jitter.index).xy
  },
  get emissionGain() {
    return film(filmLayout.jitter.index).z
  },
  get bloomGain() {
    return film(filmLayout.jitter.index).w
  },
  get bounceGain() {
    return film(filmLayout.bounce.index).x
  },
})
export type Film = ReturnType<typeof filmSlots>

export const frame = (input: ShaderContext['input']) => filmSlots(rows(input, 'film'))
