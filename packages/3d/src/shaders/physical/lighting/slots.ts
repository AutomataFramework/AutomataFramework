import { figureRows } from '../../shared/layout.ts'
import type { Rows } from '../../shared/records.ts'

export { directionalEnergy } from '../../surface/slots.ts'
export const figureRim = (draw: Rows) => draw(figureRows.lighting.index).rgb
