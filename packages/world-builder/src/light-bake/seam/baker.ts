import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bakeDigest } from '@automataframework/3d/bake'
import { lightHash, prepareBake, traceLight, type LightInput } from '../bake.ts'
import { encodeLight } from '../gather.ts'
import type { LightOptions } from '../../light/trace.ts'
import { readJob, save, writeJob } from './files.ts'

/** Supplies paths to scene.json, geometry.bin and the output folder. The seed controls sampling. */
export type LightBakeJob = {
  /** Path to the format 1 scene.json. */
  readonly scene: string
  /** Path to the matching AFLB geometry.bin. */
  readonly geometry: string
  /** Directory for intermediate light.bin and report.json. */
  readonly out: string
  /** Positive worker limit. The TypeScript implementation uses one worker. */
  readonly threads: number
  /** Integer sampling seed overriding the saved setting. */
  readonly seed: number
}
/** Records the boundary light.bin digest, elapsed time, ray count and maximum bounce depth. */
export type LightBakeReport = {
  readonly baker: string
  readonly version: string
  /** SHA-256 of the intermediate light.bin, in hexadecimal. */
  readonly digest: string
  readonly seconds: number
  /** Number of ray traversals, including shadows. */
  readonly rays: number
  /** Maximum number of indirect bounces per sample. */
  readonly bounces: number
  readonly warnings: readonly string[]
}
/** Bakes a file job into light.bin and report.json. */
export type LightBaker = {
  readonly name: string
  /** Runs a deterministic lighting job.
   * @param job - Input files, destination and execution settings.
   */
  bake(job: LightBakeJob): Promise<LightBakeReport>
}
/** The baker of `light-bake`, behind the seam. */
export const typescriptBaker: LightBaker = {
  name: 'typescript',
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
/** Read normalized float RGBM planes in layout order, followed by the unchanged probe and vertex streams. */
export async function keepBake(input: LightInput, options: LightOptions | undefined, out: string) {
  const prepared = prepareBake(input, options)
  const job = writeJob(prepared, out)
  await typescriptBaker.bake(job)
  const bytes = readFileSync(join(out, 'light.bin'))
  let offset = 0
  const atlases = prepared.regions.map(({ width, height }) => {
    const values = new Float32Array(bytes.buffer, bytes.byteOffset + offset, width * height * 4)
    offset += values.byteLength
    return Uint8Array.from(values, (value) => Math.round(value * 255))
  })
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
