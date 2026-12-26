import type { Node } from 'three/webgpu'
import type { Rows } from '../../shared/records.ts'

export const directionalEnergy = (draw: Rows, sample: Node<'int'>) => draw(sample.div(2).add(10))
export const figureRim = (draw: Rows) => draw(10).rgb
