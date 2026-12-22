import type { Batch3D, DrawList3D } from '@automataframework/3d'

export function splatScales3D(
  draw: (batch: Batch3D, frame: DrawList3D, width: number, height: number) => { data: Float32Array },
) {
  const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const frame: DrawList3D = {
    projection: identity,
    solid: { background: [], draws: [], program: { pass: 'splat', vertex: '', fragment: '', wgsl: '' } },
    faded: [],
  }
  const vertices = new Float32Array(16)
  const regions = new Uint8Array([7])
  function scale(geometry: Batch3D['geometry']) {
    const batch = { geometry, uniforms: identity, joints: new Float32Array(12) }
    // A negative scale selects the baked footprint in both shader languages.
    return draw(batch, frame, 640, 360).data[68]!
  }
  return {
    live: scale({ vertices, live: {} }),
    liveTagged: scale({ vertices, live: {}, regions }),
    baked: scale({ vertices }),
    bakedTagged: scale({ vertices, regions }),
  }
}
