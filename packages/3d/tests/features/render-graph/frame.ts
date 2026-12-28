import type { FrameView3D } from '../../../src/render-graph/types.ts'

export function frame(width: number, height: number): FrameView3D {
  return {
    lines: 0,
    width,
    height,
    tick: 0,
    tickProgress: 0,
    milliseconds: 0,
    quality: 'medium',
    photo: false,
    fading: false,
    camera: {
      position3D: { x: 0, y: 0, z: 2 },
      target3D: { x: 0, y: 0, z: 0 },
      near: 0.1,
      far: 100,
      projection: { type: 'orthographic', height: 2 },
    },
    draws: {
      projection: new Float32Array(16),
      faded: [],
      solid: { draws: [], background: [0, 0, 0, 0], program: { pass: 'mesh' } },
    },
  }
}
