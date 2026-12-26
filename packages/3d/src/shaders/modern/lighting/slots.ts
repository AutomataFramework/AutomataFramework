import { figureRows } from '../../shared/layout.ts'
import { materialRows } from './layout.ts'
import type { Node } from 'three/webgpu'
import type { Rows } from '../../shared/records.ts'

export const directionalEnergy = (draw: Rows, sample: Node<'int'>) => draw(sample.div(2).add(materialRows.energy.index))
export const figureRim = (draw: Rows) => draw(figureRows.lighting.index).rgb
