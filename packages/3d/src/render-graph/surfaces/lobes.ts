import type { InputValue } from '@automataframework/core/render'
import { lobeNames, type Material } from '../../materials/material.ts'

export function bindLobes(file: Material | undefined, features: string[], inputs: Record<string, InputValue>) {
  if (!file || !lobeNames.some((name) => file[name])) return
  features.push('MATERIAL_LOBES')
  inputs.materialLobes = Float32Array.of(...lobeNames.map((name) => file[name] ?? 0), file.roughness, file.metallic)
}
