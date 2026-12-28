import { uniformRow } from '../../shared/layout.ts'

export const sceneRows = {
  colour: uniformRow(4),
  finish: uniformRow(5),
  daylight: uniformRow(6),
  glowRegion: uniformRow(7),
  skyTop: uniformRow(8),
} as const
export const vintageSceneOffset = {
  rainEyeTime: sceneRows.colour.x,
  colour: sceneRows.colour.x,
  opacity: sceneRows.colour.w,
  finish: sceneRows.finish.x,
  emissiveReflection: sceneRows.finish.y,
  daylight: sceneRows.daylight.x,
  rain: sceneRows.daylight.w,
  glowRegion: sceneRows.glowRegion.x,
  skyTop: sceneRows.skyTop.x,
  metallic: sceneRows.skyTop.w,
} as const
