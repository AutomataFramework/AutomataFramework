import type { GlobalUniforms, GlobalUniformType } from '../contract/types.ts'
import { shaderInput } from '../programs/program.ts'

export function globalValues(): GlobalUniforms {
  const entries = new Map<string, { type: GlobalUniformType; input: ReturnType<typeof shaderInput> }>()
  function find(name: string) {
    const entry = entries.get(name)
    if (!entry)
      throw Error('Unknown global uniform "' + name + '". Known names: ' + ([...entries.keys()].join(', ') || 'none'))
    return entry.input
  }
  return {
    get names() {
      return [...entries.keys()]
    },
    declare(name, type) {
      const previous = entries.get(name)
      if (previous && previous.type !== type)
        throw Error('Global uniform "' + name + '" was declared as ' + previous.type + ' and ' + type + '.')
      if (!previous) entries.set(name, { type, input: shaderInput({ name, type }) })
    },
    set(name, value) {
      find(name).set(value)
    },
    node: (name) => find(name).node,
  }
}
