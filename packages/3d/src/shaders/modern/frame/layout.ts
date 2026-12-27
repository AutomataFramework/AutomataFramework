import { lampRows } from '../../shared/lamps.ts'
import { contactLimit, contactRows, floatsPerRow, lens, uniformRow } from '../../shared/layout.ts'

export const filmLayout = {
  lens,
  fog: uniformRow(5),
  viewport: uniformRow(6),
  eye: uniformRow(7),
  projection: uniformRow(8),
  waterBounds: uniformRow(12),
  water: uniformRow(13),
  jitter: uniformRow(14),
  bounce: uniformRow(15),
} as const
export const filmOffset = {
  time: lens.y,
  hasFixedExposure: lens.w,
  fogDensity: filmLayout.fog.w,
  hasPreviousFrame: filmLayout.viewport.y,
  size: filmLayout.viewport.z,
  eye: filmLayout.eye.x,
  waterHeight: filmLayout.eye.w,
  projection: filmLayout.projection.x,
  jitterX: filmLayout.jitter.x,
  jitterY: filmLayout.jitter.y,
  emissionGain: filmLayout.jitter.z,
} as const
export const filmLength = filmLayout.bounce.index + 1
export const drawView = uniformRow(9)

export const lightRows = {
  sun: uniformRow(0),
  radiance: uniformRow(1),
  radii: uniformRow(2),
  shadow: uniformRow(3),
  cascades: uniformRow(4),
  // A parallel view needs one cascade. Its second matrix holds the three cell axes and the grid centre.
  across: uniformRow(8),
  up: uniformRow(9),
  back: uniformRow(10),
  centre: uniformRow(11),
  eye: uniformRow(20),
  points: uniformRow(21),
} as const
export const lightOffset = {
  pointCount: lightRows.sun.w,
  skyMaxLevel: lightRows.radiance.w,
  cascadeRadius: lightRows.radii.x,
  cascadeCount: lightRows.shadow.x,
  shadowCount: lightRows.shadow.w,
  eye: lightRows.eye.x,
  ambientStrength: lightRows.eye.w,
} as const
export const cascadeRows = 4
export const pointLimit = 240
export const contactStart = (limit: number) => lightRows.points.index + Math.min(limit, pointLimit) * lampRows
export const lightLength = (limit: number) => contactStart(limit) + contactLimit * contactRows
export const pointOffset = (index: number) => lightRows.points.x + index * lampRows * floatsPerRow
export const cascadeOffset = (index: number) => lightRows.cascades.x + index * cascadeRows * floatsPerRow
