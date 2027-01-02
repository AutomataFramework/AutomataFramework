import type { Atmosphere } from '../../appearance/types.ts'

// Cached draws keep this array while a camera or a blend changes the current atmosphere.
export function bakedSkyColours() {
  const values = new Float32Array(12)
  return {
    values,
    update({ sky }: Atmosphere) {
      values.set(sky.top, 0)
      values.set(sky.horizon, 4)
      values.set(sky.ground, 8)
    },
  }
}
