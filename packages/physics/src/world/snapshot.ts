const charCodeChunkSize = 32_768

export function encodeSnapshot(bytes: Uint8Array): string {
  let text = ''
  for (let offset = 0; offset < bytes.length; offset += charCodeChunkSize) {
    text += String.fromCharCode(...bytes.subarray(offset, offset + charCodeChunkSize))
  }
  return btoa(text)
}

export function decodeSnapshot(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0))
}
