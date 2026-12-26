export const repeat = 10497
export const clampToEdge = 33071
export const mirroredRepeat = 33648

export const signedByte = 5120
export const unsignedByte = 5121
export const signedShort = 5122
export const unsignedShort = 5123
export const unsignedInt = 5125
export const float32 = 5126

export const componentTypes: readonly number[] = [
  signedByte,
  unsignedByte,
  signedShort,
  unsignedShort,
  unsignedInt,
  float32,
] as const
export const indexFormats: readonly number[] = [unsignedByte, unsignedShort, unsignedInt] as const
