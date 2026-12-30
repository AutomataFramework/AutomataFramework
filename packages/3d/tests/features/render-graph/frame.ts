import { scenePass } from '../../../src/render-graph/passes/scene.ts'
import type { RenderOwner, RenderTexture } from '@automataframework/core/render'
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

export function drawFixture(
  owner: RenderOwner,
  into: RenderTexture,
  view: FrameView3D,
  scene: import('three/webgpu').Scene,
) {
  const previous = owner.renderer.getRenderTarget()
  const pass = scenePass(owner, { name: into.name, into, draws: 'solid', scene, clear: [0, 0, 0, 0] })
  try {
    pass.run(view)
  } finally {
    owner.renderer.setRenderTarget(previous)
    pass.destroy()
  }
}
