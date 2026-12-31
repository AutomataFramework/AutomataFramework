import type { ShaderFile } from '@automataframework/core'
import type { InputValue, RenderOwner, ShaderSource } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import { channels } from '../materials/colour.ts'
import type { Cards } from './batch.ts'
import type { TextureSource } from '../geometry/batches.ts'

type Library = {
  files: ReadonlyMap<string, ShaderFile>
  sources: readonly ShaderSource[]
  programs: Map<string, ShaderSource>
}
export const spriteShaders = attachment<RenderOwner['programs'], Library>()
const parameter = (name: string) => 'ink_' + name

export function spriteShader(
  owner: RenderOwner,
  cards: Cards,
  base: ShaderSource,
  inputs: Record<string, InputValue>,
  texture: (source: TextureSource, nearest: boolean) => InputValue,
) {
  const { sprite } = cards.items[0]!
  const id = sprite.shader ?? cards.material?.shader
  if (!id) return base
  const library = spriteShaders.get(owner.programs)
  const file = library?.files.get(id)
  const source = library?.sources.find((item) => item.name === file?.source)
  if (!library || file?.use !== 'material' || !source) throw Error('Missing sprite shader "' + id + '".')
  for (const field of file.fields) {
    const name = parameter(field.id)
    const value = sprite.params?.[field.id] ?? cards.material?.params?.[field.id] ?? field.start
    if (field.type === 'image' && typeof value === 'string') {
      const image = cards.images.get(value)
      if (!image) throw Error('Missing sprite shader image "' + value + '".')
      inputs[name] = texture(image, cards.nearest)
    } else if (field.type === 'colour' && typeof value === 'string') inputs[name] = channels(value)
    else if (typeof value === 'number' || Array.isArray(value)) inputs[name] = value
    else throw Error('Invalid sprite shader field "' + field.id + '".')
  }
  const name = base.name + ' / ' + id
  let program = library.programs.get(name)
  if (!program) {
    program = {
      ...base,
      name,
      get inputs() {
        return [...base.inputs, ...source.inputs.map((input) => ({ ...input, name: parameter(input.name) }))]
      },
      build(context) {
        const ink = source.build({ ...context, input: (key) => context.input(parameter(key)) }).colour
        const painted = { ...context, ink }
        return base.build(painted)
      },
    }
    library.programs.set(name, program)
    owner.programs.add([program])
  }
  return program
}
