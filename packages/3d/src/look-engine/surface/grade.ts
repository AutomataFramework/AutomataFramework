import { filmLength, filmOffset } from '../../shaders/shared/layout.ts'
import { floatsPerRow } from '../../shaders/shared/layout.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { GradeSettings } from '@automataframework/core'
import { atmospherePresets, gradeData3D, type Atmosphere } from '../../scene.ts'
import { referenceEV } from '../quality/meter.ts'
import type { HeightFog } from '../../physical/vertices/fog.ts'
/** Configures the film response for display. */
export type Film = {
  lighting?: Atmosphere['gains'] & { lux: number }
  figureRim?: number
  grade?: GradeSettings
  fog?: HeightFog
  toneMap?: 'none' | 'ACES' | 'AgX'
  lessMotion?: boolean
  time?: number
  manualEV100?: number
  jitter?: boolean
}
export function surfaceSettings(look: FrameLook3D['look']) {
  return { textureFilter: look.textureFilter, splatSky: look.splatSky ?? 0, gridLines: look.gridLines ?? 0 }
}
export function filmFromLook({ air, grade, lessMotion, look, passes }: FrameLook3D): Film {
  const { gains, meter, figureRim, fog } = air
  return {
    lighting: { ...gains, lux: meter },
    figureRim,
    fog,
    grade: passes.post === 'screen' ? { sharpness: 0 } : grade,
    lessMotion,
    toneMap: passes.post === 'screen' ? 'ACES' : look.toneMap,
    jitter: (passes.antiAliasing === 'temporal' || passes.upscale === 'temporal') && look.jitter !== false,
    ...(passes.post === 'film' && passes.exposure === 'off' && { manualEV100: referenceEV }),
  }
}
export function filmData3D(film: Film = {}, exposure = 1) {
  const fog = film.fog ?? atmospherePresets.day!.fog
  const data = new Float32Array(filmLength * floatsPerRow)
  gradeData3D(film.grade ?? {}, { ...film, exposure }, data)
  data.set(
    [Number(film.manualEV100 !== undefined), ...fog.colour, Math.max(0, fog.density), Math.max(0, fog.falloff)],
    filmOffset.hasFixedExposure,
  )
  const { emission = 1, bloom = 0.34, bounce = 0 } = film.lighting ?? {}
  data.set([emission, bloom, bounce], filmOffset.emissionGain)
  return data
}
