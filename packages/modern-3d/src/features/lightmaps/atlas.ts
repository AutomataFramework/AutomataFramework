export const neutral3D = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 32]) }
export function lightmap3D(width: number, height: number, bytes: Uint8Array<ArrayBuffer>) {
  if (width < 1 || height < 1 || bytes.length !== width * height * 4) throw RangeError('Invalid RGBM atlas')
  return { width, height, bytes, wrapS: 33071, wrapT: 33071 }
}
