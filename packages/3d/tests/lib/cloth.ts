import type { Geometry } from '../../src/geometry/batches.ts'
import { bindCloth } from '../../src/figure-draw/cloth/binding.ts'
import { frameFor } from '../../src/figure-draw/deform/deformers.ts'

export function clothFrame(geometry: Geometry, attributes: Float32Array) {
  bindCloth(geometry, { attributes, particles: [], order: [0], rig: { joints: [] } })
  return (bones: Float32Array, offsets: Float32Array) => {
    const frame = { figure: 'dressed', tick: 0, lessMotion: false, bones, offsets, morphs: {} }
    frameFor.set(bones, { frame, nodes: [] })
    return frame
  }
}
