import { shaderInput, type ShaderInput } from '@automataframework/core/render'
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

function bind(
  context: NodeContext,
  input: ShaderInput,
  value: Binding,
  updates: (() => void)[],
  supplied: Screen['inputs'],
  parameters: ShaderChoice['parameters'],
) {
  if (typeof value === 'string') return context.read(value)
  if (typeof value === 'function') return value(context)
  const binding = shaderInput(input, parameters)
  updates.push(() => binding.set(supplied[input.name] as InputValue))
  return binding.node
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
        if (value !== undefined) bindings.set(input.name, bind(context, input, value, updates, inputs, parameters))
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
