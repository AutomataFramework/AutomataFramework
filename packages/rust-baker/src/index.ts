import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { LightBaker, LightBakeReport } from '@automataframework/world-builder'

/** Overrides the executable, worker count or indirect lighting model. */
export type RustBakerOptions = {
  binary?: string
  threads?: number
  bounces?: number
  albedoBounce?: boolean
}

/** Locates the package's release build, without starting Cargo.
 * @param binary - Explicit path to a compatible standalone executable.
 */
export function resolveRustBakerBinary(binary?: string) {
  const suffix = process.platform === 'win32' ? '.exe' : ''
  return binary ?? join(import.meta.dirname, '../native/target/release/automata-light-baker' + suffix)
}

/** Creates a file baker with fixed tracing options.
 * @param options - Defaults to two neutral bounces and the job's worker count.
 */
export function createRustBaker(options: RustBakerOptions = {}): LightBaker {
  const { binary, threads, bounces = 2, albedoBounce = false } = options
  return {
    name: 'rust',
    version: '1',
    settings: JSON.stringify({ revision: 2, bounces, albedoBounce }),
    async bake(job) {
      const args = [
        '--scene',
        job.scene,
        '--geometry',
        job.geometry,
        '--out',
        job.out,
        '--threads',
        String(threads ?? job.threads),
        '--seed',
        String(job.seed),
        '--bounces',
        String(bounces),
      ]
      if (job.hash) args.push('--hash', job.hash)
      if (albedoBounce) args.push('--albedo-bounce')
      await promisify(execFile)(resolveRustBakerBinary(binary), args)
      return JSON.parse(await readFile(join(job.out, 'report.json'), 'utf8')) as LightBakeReport
    },
  }
}

/** Two neutral bounces for comparison with the default baker. */
export const rustBaker: LightBaker = createRustBaker()
