import { attribute, varying } from 'three/tsl'

export function cornerOcclusion(features: readonly string[]) {
  if (features.includes('CORNER_OCCLUSION')) return varying(attribute<'float'>('cornerOcclusion', 'float'))
}
