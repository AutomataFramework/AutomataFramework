import { uniformRow } from '../../shared/layout.ts'
import { materialRows } from '../lighting/layout.ts'
import { drawView } from '../frame/layout.ts'

export const creaseMinimum = uniformRow(7)
export const creaseMaximum = uniformRow(8)
export const sceneOffset = {
  lightingMode: materialRows.finish.w,
  pond: materialRows.texture.x,
  decalCutout: creaseMinimum.w,
  hasLightmapRegion: creaseMaximum.w,
  opacity: drawView.w,
} as const
