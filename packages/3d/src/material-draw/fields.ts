import { attribute, mat4, vec2, vec3, vec4 } from 'three/tsl'
import { packOwner, type ShaderSource, type GlobalUniformType, type ShaderNode } from '@automataframework/core/render'
import type { ShaderFile } from '@automataframework/core'
import { channels } from '../materials/colour.ts'
import type { InstanceUniforms } from '../geometry/batches.ts'

const widths = { f32: 1, vec2: 2, vec3: 3, vec4: 4 }
const types = { number: 'f32', colour: 'vec3', vector2D: 'vec2', vector3D: 'vec3' } as const
type Field = { name: string; type: GlobalUniformType; offset: number; start: readonly number[] }

function layout(file: ShaderFile, source: ShaderSource) {
  const fields: Field[] = []
  let offset = 0
  for (const { id, type, start, per } of file.fields) {
    if (per !== 'instance') continue
    if (type === 'image') throw Error(file.id + ': images belong to the material.')
    const input = source.inputs.find((item) => item.name === id)
    if (input?.type !== types[type] || input.length)
      throw Error(file.id + ' needs a ' + types[type] + ' input named ' + id + '.')
    const numbers = typeof start === 'string' ? channels(start) : typeof start === 'number' ? [start] : start
    fields.push({ name: id, type: input.type, offset, start: numbers })
    offset += widths[input.type]
  }
  if (offset > 16) throw Error('Shader "' + file.id + '" exceeds 16 instance numbers.')
  return { fields, width: offset }
}

// Four packed attributes cover even sixteen independent scalar fields on WebGL2.
function fieldNode({ offset, type }: Field): ShaderNode {
  const at = (index: number) =>
    attribute<'vec4'>('values' + Math.floor((offset + index) / 4), 'vec4')[
      (['x', 'y', 'z', 'w'] as const)[(offset + index) % 4]!
    ]
  if (type === 'f32') return at(0)
  if (type === 'vec2') return vec2(at(0), at(1))
  if (type === 'vec3') return vec3(at(0), at(1), at(2))
  return vec4(at(0), at(1), at(2), at(3))
}
const column = (index: number) => attribute<'vec4'>('clip' + index, 'vec4')
export function instanceShader(file: ShaderFile, source: ShaderSource) {
  const { fields, width } = layout(file, source)
  const names = fields.map((field) => field.name)
  const shader: ShaderSource = {
    ...source,
    name: source.name + ' / ' + file.id,
    get inputs() {
      return source.inputs.filter((input) => !names.includes(input.name))
    },
    instanceUniforms: fields.map(({ name, type }) => ({ name, type })),
    build(context) {
      const nodes = new Map(fields.map((field) => [field.name, fieldNode(field)]))
      const result = source.build({ ...context, input: (name) => nodes.get(name) ?? context.input(name) })

      const transform = mat4(column(0), column(1), column(2), column(3))
      const position = result.position ?? transform.mul(vec4(attribute<'vec3'>('position', 'vec3'), 1))
      const owner = packOwner(attribute<'float'>('pickId', 'float'))
      return { ...result, position, outputs: { ...result.outputs, owner } }
    },
  }
  function pack(data: Float32Array, at: number, values: InstanceUniforms = {}) {
    for (const name of Object.keys(values))
      if (!names.includes(name)) throw Error(file.id + ' has no instance field "' + name + '".')
    for (const field of fields) {
      const value = values[field.name] ?? field.start
      const numbers = typeof value === 'number' ? [value] : value
      if (numbers.length !== widths[field.type])
        throw Error(file.id + ' needs ' + widths[field.type] + ' numbers for ' + field.name + '.')
      data.set(numbers, at + field.offset)
    }
  }
  return { shader, source, fields, names, pack, width }
}
