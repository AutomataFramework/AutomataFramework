import type { Node } from 'three/webgpu'
import { drawView } from '../shared/layout.ts'
import type { Rows } from '../shared/records.ts'
import { materialRows } from './layout.ts'

export const drawEye = (draw: Rows) => draw(drawView.index).xyz
export const directionalEnergy = (draw: Rows, sample: Node<'int'>) => draw(sample.div(2).add(materialRows.energy.index))
