import type { BuiltScene3D } from '../built-scene/types.ts'
import type { FramePipeline3D } from '../stage/pipeline.ts'

const adapter = Symbol('3D look')
export type LookDefinition3D = { readonly name: string; readonly [adapter]: unknown }
type LookAdapter3D = {
  scene?: BuiltScene3D
  open(): Promise<FramePipeline3D>
}

export function defineLook3D(name: string, implementation: LookAdapter3D): LookDefinition3D {
  return { name, [adapter]: implementation }
}
export function adapterOf(look: LookDefinition3D) {
  return look[adapter] as LookAdapter3D
}

export function plainLook3D(): LookDefinition3D {
  return defineLook3D('plain', {
    async open() {
      const { shaderPipeline3D } = await import('../stage/pipeline.ts')
      const { plainLook3D: shader } = await import('../look/plain.ts')
      return shaderPipeline3D(shader)
    },
  })
}
