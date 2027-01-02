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
  /** Hexadecimal input digest supplied by keepBake for alternate implementations. */
  readonly hash?: string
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
  readonly version?: string
  /** Output-affecting options, independent of worker count. */
  readonly settings?: string
  /** Runs a deterministic lighting job.
   * @param job - Input files, destination and execution settings.
   */
  bake(job: LightBakeJob): Promise<LightBakeReport>
}
