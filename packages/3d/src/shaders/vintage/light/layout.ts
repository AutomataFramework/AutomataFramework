import { contactLimit, contactRows, floatsPerRow, uniformRow } from '../../shared/layout.ts'

export const atmosphereRows = {
  fade: uniformRow(9),
  eye: uniformRow(18),
  fog: uniformRow(19),
} as const
export const atmosphereOffset = {
  ditherFade: atmosphereRows.fade.z,
  lowSun: atmosphereRows.fade.w,
  eye: atmosphereRows.eye.x,
} as const

export const environmentHeader = uniformRow(1)
export const vintagePointLimit = 32
export const vintagePointRows = 3
export const coneRow = 2
export const pointStride = vintagePointRows * floatsPerRow
export const vintageLightRows = {
  sunProjection: uniformRow(vintagePointLimit * vintagePointRows),
  sunDirectionStrength: uniformRow(100),
  sunTintAmbient: uniformRow(101),
  contacts: uniformRow(102),
  firstStrength: uniformRow(103),
} as const
export const vintageLightLength = vintageLightRows.contacts.index + contactLimit * contactRows
