import { int, ivec2, screenCoordinate, textureLoad, textureSize, vec2 } from 'three/tsl'
import type { TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { filmLayout, filmLength } from './layout.ts'
import { rows, matrixAt, type Pair } from './records.ts'

export const pictures = (...names: string[]): ShaderInput[] => names.map((name) => ({ name, type: 'texture' }))
export const pixelAt = (image: TextureNode) => textureLoad(image, ivec2(screenCoordinate.xy))
export const filmInput: ShaderInput = { name: 'film', type: 'vec4', length: filmLength }
export const imageAt = (input: ShaderContext['input'], name = 'image') => input(name) as TextureNode
export const sizeOf = (image: TextureNode) => vec2(textureSize(image, int(0)))

export function viewFilm(input: ShaderContext['input']) {
  const film = rows(input, 'film')
  return { projection: matrixAt(film, filmLayout.projection.index), eye: film(filmLayout.eye.index).xyz }
}

export const filmRows = (input: ShaderContext['input']) => input('film') as unknown as UniformArrayNode<'vec4'>
export const onScreen = (uv: Pair) => uv.x.min(uv.y).greaterThanEqual(0).and(uv.x.max(uv.y).lessThanEqual(1))
