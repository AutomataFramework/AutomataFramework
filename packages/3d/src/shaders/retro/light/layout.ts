import { lampRows, retroPointLimit } from '../../shared/lamps.ts'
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

export { environmentHeader } from '../../shared/shelter/roof.ts'
export { retroPointLimit } from '../../shared/lamps.ts'
export const pointStride = lampRows * floatsPerRow
const lampEnd = retroPointLimit * lampRows
const sunMatrixRows = 4
const contacts = uniformRow(lampEnd + sunMatrixRows + 2)
export const retroLightRows = {
  sunProjection: uniformRow(lampEnd),
  sunDirectionStrength: uniformRow(lampEnd + sunMatrixRows),
  sunTintAmbient: uniformRow(lampEnd + sunMatrixRows + 1),
  contacts,
  firstStrength: uniformRow(contacts.index + 1),
} as const
export const retroLightLength = retroLightRows.contacts.index + contactLimit * contactRows
