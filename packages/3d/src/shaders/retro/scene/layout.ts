import { uniformRow } from '../../shared/layout.ts'

export const sceneRows = {
  colour: uniformRow(4),
  finish: uniformRow(5),
  daylight: uniformRow(6),
  glowRegion: uniformRow(7),
  skyTop: uniformRow(8),
  // Scene meshes leave rows 10 through 17 free between the fade controls and the eye.
  layers: uniformRow(10),
} as const
export const retroSceneOffset = {
  rainEyeTime: sceneRows.colour.x,
  colour: sceneRows.colour.x,
  opacity: sceneRows.colour.w,
  finish: sceneRows.finish.x,
  emissiveReflection: sceneRows.finish.y,
  daylight: sceneRows.daylight.x,
  glowRegion: sceneRows.glowRegion.x,
  skyTop: sceneRows.skyTop.x,
  metallic: sceneRows.skyTop.w,
} as const
