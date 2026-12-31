/** Controls how fog density varies with elevation. */
export type HeightFog = {
  density: number
  falloff: number
  colour: readonly [number, number, number]
  height?: number
  scatter?: number | undefined
  forward?: number | undefined
  reach?: number | undefined
}
