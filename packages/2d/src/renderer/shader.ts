import {
  contentValue,
  shader,
  type Renderer,
  type ShaderFile,
  type QuadOptions,
  type ShaderModule,
} from '@automataframework/core'
import type { InputValue, ShaderSource } from '@automataframework/core/render'
import { started } from './renderer.ts'
import { paintOf } from './color.ts'

export async function loadSpriteShaders(renderer: Renderer, sources: readonly ShaderModule[]) {
  const { manifest, read } = renderer
  if (!manifest || !read) return
  const live = started(renderer)
  const modules = new Map(sources.map((source) => [source.name, live.cards.register(source as ShaderSource)]))
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'shader') return
      const file = contentValue(shader, JSON.parse(await (await read(entry.path)).text()))
      const source = modules.get(file.source)
      if (source)
        live.shaders.set(entry.id, (params, group) => {
          if (group && file.use !== 'filter') throw Error('Give a group a filter shader.')
          return { source, inputs: shaderInputs(renderer, file, params) }
        })
    }),
  )
}

function shaderInputs(renderer: Renderer, file: ShaderFile, params: QuadOptions['params']) {
  const live = started(renderer)
  const inputs: Record<string, InputValue> = {}
  for (const field of file.fields) {
    const value = params?.[field.id] ?? field.start
    if (field.type === 'colour' && typeof value === 'string') {
      const { tint } = paintOf(value, live.palette)
      inputs[field.id] = [tint >> 16, (tint >> 8) & 255, tint & 255].map((channel) => channel / 255)
    } else if (field.type === 'image' && typeof value === 'string') {
      const picture = live.textures.get(value)
      if (!picture) throw Error('Missing shader image "' + value + '".')
      inputs[field.id] = picture.atlas
    } else if (typeof value === 'number' || Array.isArray(value)) inputs[field.id] = value
    else throw Error('Invalid sprite shader field "' + field.id + '".')
  }
  return inputs
}
