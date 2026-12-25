import type { FrameLook3D } from '../../stage/pipeline.ts'
import type { GradeSettings } from '@automataframework/core'
import { atmospherePresets3D, gradeData3D, type Atmosphere3D } from '../../scene.ts'
import { referenceEV3D } from './meter.ts'
import type { HeightFog3D } from '../pbr/fog.ts'
export type Film3D = {
  lighting?: Atmosphere3D['gains'] & { lux: number }
  figureRim?: number
  grade?: GradeSettings
  fog?: HeightFog3D
  toneMap?: 'none' | 'ACES' | 'AgX'
  lessMotion?: boolean
  time?: number
  manualEV100?: number
  jitter?: boolean
}
export function filmFromLook({ air, grade, lessMotion, look, passes }: FrameLook3D): Film3D {
  const { gains, meter, figureRim, fog } = air
  return {
    lighting: { ...gains, lux: meter },
    figureRim,
    fog,
    grade,
    lessMotion,
    toneMap: look.toneMap,
    jitter: passes.antiAliasing === 'temporal' && look.jitter !== false,
    ...(passes.exposure === 'off' && { manualEV100: referenceEV3D }),
  }
}
// Vectors 0–4 grade and lens, 5–6 fog and viewport, 7 eye, 8–11 clip transform, 12–13 water, 14.xy NDC jitter.
export function filmData3D(film: Film3D = {}, exposure = 1) {
  const fog = film.fog ?? atmospherePresets3D.day!.fog
  const data = new Float32Array(64)
  gradeData3D(film.grade ?? {}, { ...film, exposure }, data)
  data.set(
    [Number(film.manualEV100 !== undefined), ...fog.colour, Math.max(0, fog.density), Math.max(0, fog.falloff)],
    19,
  )
  const { emission = 1, bloom = 0.34, bounce = 0 } = film.lighting ?? {}
  data.set([emission, bloom, bounce], 58)
  return data
}
