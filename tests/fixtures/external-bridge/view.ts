import { openRenderOwner } from '@automataframework/core/render'
import type { Renderer } from '@automataframework/core'
import { createRenderTexture, drawSprite3D, renderView, releaseView, type SecondView } from '@automataframework/3d'

export const shot = (x: number) => ({
  position3D: { x, y: 0, z: 4 },
  target3D: { x, y: 0, z: 0 },
  near: 0.1,
  far: 100,
  projection: { type: 'perspective' as const, fieldOfView: 45 },
})

export async function monitor(canvas: HTMLCanvasElement, api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const texture = createRenderTexture(owner, 'sample-screen', { width: 64, height: 64, colour: 'rgba8unorm' })
  const view: SecondView = { camera: shot(-1), look: 'sample' }
  return {
    owner,
    capture() {
      renderView(owner, texture, view)
    },
    draw(renderer: Renderer) {
      drawSprite3D(renderer, texture, { position3D: { x: 0.8, y: 0, z: 0 }, pixelsPerUnit: 46, shading: 'raw' })
    },
    release() {
      releaseView(owner, texture)
    },
  }
}
