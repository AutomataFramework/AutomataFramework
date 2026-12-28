import { shaderInput } from '@automataframework/core/render'
import type { InputValue, ShaderChoice, ShaderNode, ShaderSource } from '@automataframework/core/render'
import type { NodeContext, RenderNode } from '../types.ts'

type Binding = InputValue | string | ((context: NodeContext) => ShaderNode)
export type Screen = {
  name: string
  output: string
  source: ShaderSource
  inputs: Record<string, Binding>
  choice?: ShaderChoice
}

/** Screen shaders take the same named pictures and vec4 blocks as the material programs. */
export function screenNode({ name, output, source, inputs, choice = {} }: Screen): RenderNode {
  const updates: (() => void)[] = []
  return {
    name,
    reads: Object.values(inputs).filter((value) => typeof value === 'string'),
    writes: [output],
    build(context) {
      updates.length = 0
      const defaults = Object.fromEntries(source.parameters.map((parameter) => [parameter.name, parameter.default]))
      const parameters = { ...defaults, ...choice.parameters }
      const bindings = new Map<string, ShaderNode>()
      for (const input of source.inputs) {
        const value = inputs[input.name]
        if (typeof value === 'string') bindings.set(input.name, context.read(value))
        else if (typeof value === 'function') bindings.set(input.name, value(context))
        else if (value !== undefined) {
          const binding = shaderInput(input, parameters)
          updates.push(() => binding.set(inputs[input.name] as InputValue))
          bindings.set(input.name, binding.node)
        }
      }
      const { colour } = source.build({
        globals: context.owner.globalUniforms.node,
        choice: { features: choice.features ?? [], parameters },
        input(key) {
          const node = bindings.get(key)
          if (!node) throw Error(`"${name}" needs the input "${key}".`)
          return node
        },
      })
      return { [output]: colour }
    },
    update() {
      for (const refresh of updates) refresh()
    },
  }
}
