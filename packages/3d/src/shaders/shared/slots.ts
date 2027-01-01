import { figureRows, lens } from './layout.ts'
import { mat3 } from 'three/tsl'
import { matrixAt, type Rows } from './records.ts'

export const previousClipTransform = (draw: Rows) => matrixAt(draw, figureRows.previousClip.index)
export const clipTransform = (draw: Rows) => matrixAt(draw, figureRows.clip.index)
export const figureNormals = (draw: Rows) =>
  mat3(
    draw(figureRows.normals.index).xyz,
    draw(figureRows.normals.index + 1).xyz,
    draw(figureRows.normals.index + 2).xyz,
  )
export const figureTint = (draw: Rows) => draw(figureRows.tint.index).rgb
export const figureOpacity = (draw: Rows) => draw(figureRows.lighting.index).w
export const splatSettings = (draw: Rows) => draw(figureRows.splat.index)
export const figureModel = (draw: Rows) => matrixAt(draw, figureRows.model.index)
export const filmSharpness = (film: Rows) => film(lens.index).z
