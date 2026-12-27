import { translucent } from '../../packages/3d/src/figure-draw/splats/split.ts'
import type { Batch, DrawList } from '@automataframework/3d'

export function splatScales3D(
  draw: (batch: Batch, frame: DrawList, width: number, height: number) => { data: Float32Array },
) {
  const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const frame: DrawList = {
    projection: identity,
    solid: { background: [], draws: [], program: { pass: 'splat' } },
    faded: [],
  }
  const vertices = new Float32Array(16)
  const regions = new Uint8Array([7])
  function scale(geometry: Batch['geometry'], ordered = false) {
    const batch = { geometry, uniforms: identity, joints: new Float32Array(12) }
    if (ordered) translucent.set(batch, {})
    // A negative scale selects the baked footprint in both shader languages.
    return draw(batch, frame, 640, 360).data[68]!
  }
  return {
    ordered: scale({ vertices }, true),
    live: scale({ vertices, live: {} }),
    liveTagged: scale({ vertices, live: {}, regions }),
    baked: scale({ vertices }),
    bakedTagged: scale({ vertices, regions }),
  }
}
