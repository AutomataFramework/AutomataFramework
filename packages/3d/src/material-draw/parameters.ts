import type { ShaderFile } from '@automataframework/core'
import type { GpuTexture, InputValue } from '@automataframework/core/render'
import type { Material3D } from '../materials/material.ts'
import { channels } from '../materials/colour.ts'
type Pictures = Readonly<Record<string, GpuTexture>>
export function picture(pictures: Pictures, name: string) {
  const found = pictures[name]
  if (!found) throw Error('Missing shader image "' + name + '".')
  return found
}
export function parameters(shader: ShaderFile, { material, pictures }: { material: Material3D; pictures: Pictures }) {
  const values: Record<string, InputValue> = {}
  for (const field of shader.fields) {
    if (field.per === 'instance') continue
    const value = material.params?.[field.id] ?? field.start
    if (field.type === 'image' && typeof value === 'string') values[field.id] = picture(pictures, value)
    else if (field.type === 'colour' && typeof value === 'string') values[field.id] = channels(value)
    else if (typeof value === 'number' || Array.isArray(value)) values[field.id] = value
    else throw Error('Invalid shader field "' + field.id + '".')
  }
  return values
}
