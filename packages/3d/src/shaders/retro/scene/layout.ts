import { sceneRows } from '../../shared/layout.ts'

export { sceneRows }
export const retroSceneOffset = {
  rainEyeTime: sceneRows.colour.x,
  colour: sceneRows.colour.x,
  opacity: sceneRows.colour.w,
  finish: sceneRows.finish.x,
  emissiveReflection: sceneRows.finish.y,
  daylight: sceneRows.daylight.x,
  probePivot: sceneRows.daylight.w,
  glowRegion: sceneRows.glowRegion.x,
  skyTop: sceneRows.skyTop.x,
  skyHorizon: sceneRows.skyHorizon.x,
  skyGround: sceneRows.skyGround.x,
  metallic: sceneRows.skyTop.w,
} as const
