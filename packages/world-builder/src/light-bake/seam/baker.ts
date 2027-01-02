import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bakeDigest } from '@automataframework/3d/bake'
import { lightHash, prepareBake, traceLight, type LightInput } from '../bake.ts'
import { encodeLight } from '../gather.ts'
import type { LightOptions } from '../../light/trace.ts'
import { readJob, save, writeJob } from './files.ts'
import type { LightBaker } from '../contract.ts'
export type { LightBakeJob, LightBakeReport, LightBaker } from '../contract.ts'

/** The baker of `light-bake`, behind the seam. */
export const typescriptBaker: LightBaker = {
  name: 'typescript',
  version: '1',
  async bake(job) {
    const start = performance.now()
    const { fields, atlases, rays } = traceLight(readJob(job))
    const maps = atlases.map((pixels) => Buffer.from(Float32Array.from(pixels, (channel) => channel / 255).buffer))
    const light = Buffer.concat([...maps, fields])
    const seconds = (performance.now() - start) / 1000
    const digest = bakeDigest(light)
    const report = { baker: 'typescript', version: '1', digest, seconds, rays, bounces: 2, warnings: [] }
    save(job.out, 'light.bin', light)
    save(job.out, 'report.json', JSON.stringify(report))
    return report
  },
}
/** Keeps the file job and returns runtime lighting with PNG region maps.
 * @param input - Geometry, materials and optional painted light.
 * @param options - Sampling and lighting settings.
 * @param out - Directory for the replayable job, intermediate light and report.
 * @param baker - Optional alternate file baker.
 */
export async function keepBake(
  input: LightInput,
  options: LightOptions | undefined,
  out: string,
  baker: LightBaker = typescriptBaker,
) {
  const prepared = prepareBake(input, options)
  const job = writeJob(prepared, out)
  const hash = Buffer.from(lightHash(input, prepared.config, baker)).toString('hex')
  await baker.bake({ ...job, hash })
  const bytes = readFileSync(join(out, 'light.bin'))
  let offset = 0
  const atlases = prepared.regions.map(({ width, height }) => {
    const values = new Float32Array(bytes.buffer, bytes.byteOffset + offset, width * height * 4)
    offset += values.byteLength
    return Uint8Array.from(values, (value) => Math.round(value * 255))
  })
  if (
    bytes.toString('hex', offset, offset + 32) !== hash ||
    bytes.toString('ascii', offset + 32, offset + 36) !== 'LITE'
  )
    throw Error('Mismatched light bake output.')
  return encodeLight(bytes.subarray(offset), prepared.regions, atlases)
}
/**
 * Bakes light samples from a built scene.
 * @param input - World geometry and supporting assets.
 * @param options - Lighting bake configuration.
 */
export function bakeLight(input: LightInput, options: LightOptions = {}) {
  const prepared = prepareBake(input, options)
  const { fields, atlases } = traceLight(prepared)
  return encodeLight(fields, prepared.regions, atlases)
}
/** Cache one production result for repairs. Explicit lighting commands always retrace. */
let previous: Uint8Array | undefined
export function buildLight3D(input: LightInput, profile?: LightOptions) {
  if (profile) return bakeLight(input, profile)
  if (previous && lightHash(input).every((byte, index) => previous![index] === byte)) return previous
  const bytes = bakeLight(input)
  previous = bytes.length <= 16 * 1024 * 1024 ? bytes : undefined
  return bytes
}
