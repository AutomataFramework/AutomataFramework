import type { ShaderInput } from '@automataframework/core/render'

export const tileColumns = 4
export const pictureLimit = tileColumns * tileColumns
export const pictureInputs: readonly ShaderInput[] = Object.freeze([
  { name: 'lampPictures', type: 'vec4', length: pictureLimit, feature: 'LAMP_PICTURES' },
  { name: 'lampAtlas', type: 'texture', feature: 'LAMP_PICTURES' },
] as const)
