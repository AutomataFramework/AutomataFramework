import { lampRows, pointLimit } from '../../shared/lamps.ts'
import { contactLimit, contactRows, floatsPerRow, uniformRow } from '../../shared/layout.ts'
export { filmLayout, filmLength, filmOffset, drawView } from '../../shared/layout.ts'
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
export { pointLimit } from '../../shared/lamps.ts'
export const contactStart = (limit: number) => lightRows.points.index + Math.min(limit, pointLimit) * lampRows
export const lightLength = (limit: number) => contactStart(limit) + contactLimit * contactRows
export const pointOffset = (index: number) => lightRows.points.x + index * lampRows * floatsPerRow
export const cascadeOffset = (index: number) => lightRows.cascades.x + index * cascadeRows * floatsPerRow
