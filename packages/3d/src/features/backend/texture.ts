export type TextureSource3D = {
  width: number
  height: number
  wrapS?: number
  wrapT?: number
  bytes: Uint8Array<ArrayBuffer>
}
