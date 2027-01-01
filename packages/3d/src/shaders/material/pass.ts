import type { ShaderSource } from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'

const variants = attachment<ShaderSource, Map<ShaderSource, ShaderSource>>()

/** Keep the mesh vertex path and render targets when a linked shader supplies the colour. */
export function passSource(mesh: ShaderSource, colour?: ShaderSource): ShaderSource {
  if (!colour) return mesh
  const cache = variants.get(mesh) ?? new Map<ShaderSource, ShaderSource>()
  variants.set(mesh, cache)
  const existing = cache.get(colour)
  if (existing) return existing
  const source: ShaderSource = {
    ...mesh,
    name: mesh.name + ' with ' + colour.name,
    get inputs() {
      return [...mesh.inputs, ...colour.inputs.map((field) => ({ ...field, name: 'pass_' + field.name }))]
    },
    build(context) {
      const result = mesh.build(context)
      if (context.choice.features.includes('DEPTH_ONLY')) return result
      const pass = colour.build({ ...context, input: (name) => context.input('pass_' + name) })
      return { ...result, colour: pass.colour }
    },
  }
  cache.set(colour, source)
  return source
}
