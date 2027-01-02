import { readCubes } from '../reflections/probes/record.ts'
import { normalize3D, subtract3D, dot, type Vector3D } from '@automataframework/core'

/** Stores baked directional light samples for a volume. */
export type LightField = {
  reflectionProbes?: Float32Array
  indirectCoefficients?: Float32Array
  lightmaps?: Record<string, Uint8Array>
  hash: Uint8Array
  sunKeys: string[]
  positions3D: Vector3D[]
  coefficients: Float32Array
  cornerOcclusion?: Uint8Array
  paintedLight?: Uint8Array
  sky: Uint8Array
  bentNormals: Int8Array
}
// Real orthonormal basis, bands zero through two.
/** Evaluates nine spherical harmonic basis functions for a direction. */
export function harmonics({ x, y, z }: Vector3D) {
  return [
    0.2820947918,
    0.4886025119 * y,
    0.4886025119 * z,
    0.4886025119 * x,
    1.0925484306 * x * y,
    1.0925484306 * y * z,
    0.3153915653 * (3 * z * z - 1),
    1.0925484306 * x * z,
    0.5462742153 * (x * x - y * y),
  ]
}
const invalid = () => new Error('Invalid baked light data.')

/**
 * Decodes a light field and checks its expected digest.
 * @param bytes - Encoded lighting data.
 * @param expectedHash - Digest expected for the field.
 */
export function readLightField(bytes: Uint8Array, expectedHash?: Uint8Array): LightField {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (bytes.length < 52 || view.getUint32(32) !== 0x4c495445 || ![1, 2, 3, 4, 5].includes(view.getUint32(36, true)))
    throw invalid()
  const hash = new Uint8Array(bytes.subarray(0, 32))
  if (expectedHash && (expectedHash.length !== 32 || hash.some((value, index) => value !== expectedHash[index])))
    throw Error('The baked light is stale.')
  const vertices = view.getUint32(40, true),
    probes = view.getUint32(44, true),
    keys = view.getUint32(48, true)
  if (!vertices || !probes || keys < 1 || keys > 4) throw invalid()
  let offset = 52
  const sunKeys: string[] = []
  for (let key = 0; key < keys; key++) {
    const size = bytes[offset++]
    if (!size || offset + size > bytes.length) throw invalid()
    const name = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(offset, offset + size))
    if (!/^[a-z][a-z0-9-]*$/.test(name) || sunKeys.includes(name)) throw invalid()
    sunKeys.push(name)
    offset += size
  }
  const count = probes * keys * 27
  if (offset + 12 * probes + 4 * count + 3 * vertices > bytes.length) throw invalid()
  function number() {
    const value = view.getFloat32(offset, true)
    offset += 4
    if (!Number.isFinite(value)) throw invalid()
    return value
  }
  const positions3D = Array.from({ length: probes }, () => ({ x: number(), y: number(), z: number() }))
  const coefficients = new Float32Array(count)
  for (let index = 0; index < count; index++) coefficients[index] = number()
  const sky = bytes.subarray(offset, offset + vertices)
  const bentNormals = new Int8Array(bytes.buffer, bytes.byteOffset + offset + vertices, vertices * 2)
  const field: LightField = { hash, sunKeys, positions3D, coefficients, sky, bentNormals }
  const version = view.getUint32(36, true)
  if (version === 1) return field
  offset += vertices * 3
  if (version === 3 || version === 5) {
    field.paintedLight = bytes.subarray(offset, offset + vertices * 3)
    offset += vertices * 3
  }
  if (version >= 4) {
    field.cornerOcclusion = bytes.subarray(offset, offset + vertices)
    offset += vertices
  }
  if (offset + count * 4 > bytes.length) throw invalid()
  const indirectCoefficients = Float32Array.from({ length: count }, number)
  function length() {
    if (offset + 4 > bytes.length) throw invalid()
    offset += 4
    return view.getUint32(offset - 4, true)
  }
  function section() {
    const size = length()
    if (!size || offset + size > bytes.length) throw invalid()
    offset += size
    return bytes.subarray(offset - size, offset)
  }
  const lightmaps: Record<string, Uint8Array> = Object.create(null)
  let regions = length()
  if (regions === 0x45425543) {
    const cubeCount = length()
    const cubes = readCubes(view, offset, cubeCount)
    field.reflectionProbes = cubes.rows
    offset = cubes.offset
    regions = length()
  }
  for (let index = 0; index < regions; index++) {
    const name = new TextDecoder('utf-8', { fatal: true }).decode(section())
    if (Object.hasOwn(lightmaps, name)) throw invalid()
    lightmaps[name] = section()
  }
  return { ...field, lightmaps, indirectCoefficients }
}
/**
 * Samples incident diffuse lighting at a surface.
 * @param field - Baked light samples.
 * @param position3D - Surface position.
 * @param normal3D - Surface normal.
 * @param key - Lighting key or blend of keys.
 */
export function irradianceAt(
  field: LightField,
  position3D: Vector3D,
  normal3D: Vector3D,
  key: string | { from: string; to: string; mix: number } = field.sunKeys[0]!,
) {
  const nearest: { index: number; distance: number }[] = []
  for (const [index, point] of field.positions3D.entries()) {
    const delta = subtract3D(point, position3D)
    const distance = dot(delta, delta)
    if (nearest.length === 8 && distance >= nearest[7]!.distance) continue
    nearest.push({ index, distance })
    nearest.sort((a, b) => a.distance - b.distance)
    if (nearest.length > 8) nearest.pop()
    if (distance <= 1e-12) {
      nearest.length = 1
      break
    }
  }
  const basis = harmonics(normalize3D(normal3D))
  function evaluate(name: string) {
    const slot = field.sunKeys.indexOf(name)
    if (slot < 0) throw Error('Unknown sun key.')
    const colour = [0, 0, 0]
    let total = 0
    for (const { index, distance } of nearest) {
      const weight = nearest.length === 1 ? 1 : 1 / distance
      total += weight
      const start = (index * field.sunKeys.length + slot) * 27
      for (let item = 0; item < 27; item++) {
        const channel = item % 3
        colour[channel] = colour[channel]! + weight * basis[Math.floor(item / 3)]! * field.coefficients[start + item]!
      }
    }
    return colour.map((value) => Math.max(0, value / total))
  }
  if (typeof key === 'string') return evaluate(key)
  if (!(key.mix >= 0 && key.mix <= 1)) throw Error('Choose a blend from zero to one.')
  const from = evaluate(key.from),
    to = evaluate(key.to)
  return from.map((value, index) => value + (to[index]! - value) * key.mix)
}
