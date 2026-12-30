export const expectedDigest = '8c916d09548ebf2df376f5f53101556180bf78e87fe5a0e7731b19539e91973e'

export async function clockDigest() {
  const { sunDirection3D } = await import('../../src/sky/clock/sun.ts')
  const bytes = new DataView(new ArrayBuffer(10000 * 24))
  for (let index = 0; index < 10000; index++) {
    const clock = { latitude: ((index * 37) % 181) - 90, day: ((index * 53) % 365) + 1, north: (index * 73) % 360 }
    const { x, y, z } = sunDirection3D(((index * 17) % 1440) / 60, clock)
    bytes.setFloat64(index * 24, x)
    bytes.setFloat64(index * 24 + 8, y)
    bytes.setFloat64(index * 24 + 16, z)
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.buffer))
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
