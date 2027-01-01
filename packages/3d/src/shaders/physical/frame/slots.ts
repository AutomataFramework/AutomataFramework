import { figureRows } from '../../shared/layout.ts'
import { matrixAt, type Rows } from '../../shared/records.ts'
export { physicalLightSlots } from '../../shared/shadows/slots.ts'
export { filmSlots, type Film } from '../../screen/slots.ts'

export const previousClipTransform = (draw: Rows) => matrixAt(draw, figureRows.previousClip.index)
export { drawEye } from '../../surface/slots.ts'
