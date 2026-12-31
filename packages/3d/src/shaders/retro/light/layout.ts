import { lampRows } from '../../shared/lamps.ts'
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
export const pointStride = lampRows * floatsPerRow
const lampEnd = vintagePointLimit * lampRows
const sunMatrixRows = 4
const contacts = uniformRow(lampEnd + sunMatrixRows + 2)
export const vintageLightRows = {
  sunProjection: uniformRow(lampEnd),
  sunDirectionStrength: uniformRow(lampEnd + sunMatrixRows),
  sunTintAmbient: uniformRow(lampEnd + sunMatrixRows + 1),
  contacts,
  firstStrength: uniformRow(contacts.index + 1),
} as const
export const vintageLightLength = vintageLightRows.contacts.index + contactLimit * contactRows
