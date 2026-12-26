import { mat3 } from 'three/tsl'
import { matrixAt, type Rows } from './records.ts'

export const clipTransform = (draw: Rows) => matrixAt(draw, 0)
export const figureNormals = (draw: Rows) => mat3(draw(4).xyz, draw(5).xyz, draw(6).xyz)
export const figureTint = (draw: Rows) => draw(8).rgb
export const figureOpacity = (draw: Rows) => draw(10).w
export const splatSettings = (draw: Rows) => draw(17)
export const figureModel = (draw: Rows) => matrixAt(draw, 20)
export const filmSharpness = (film: Rows) => film(4).z
