import { attachment } from '../../geometry/attachment.ts'
import type { RenderOwner } from '@automataframework/core/render'

// A skipped screen pass must also redirect in-place card draws and native readback.
export const bypass = attachment<RenderOwner, { output: string; source: string }>()
export function currentPicture(owner: RenderOwner, name: string) {
  const route = bypass.get(owner)
  return owner.targets.get(route?.output === name ? route.source : name)
}

/** A scene filter must see the toned grid before any reconstruction at display resolution. */
export const nativeScreen = attachment<RenderOwner, boolean>()

// Some looks finish at display resolution. Inspection samples their native grid before display reconstruction.
export const nativeColour = attachment<RenderOwner, (phase: 'postSolid' | 'final') => Promise<Uint8Array>>()

/** Modern readback includes the final anti-aliasing step. Keep each sample aligned with its depth and label. */
export async function readPhysical(owner: RenderOwner, quad: import('three/webgpu').QuadMesh) {
  const { renderer, targets } = owner
  const { width, height } = targets
  const screen = targets.get('screen')
  if (width === screen.description.width && height === screen.description.height) return owner.read(screen)
  const before = renderer.getRenderTarget()
  const native = owner.renderTexture('native Modern', { width, height, colour: 'rgba8unorm' })
  try {
    try {
      renderer.setRenderTarget(native.target)
      quad.render(renderer)
    } finally {
      renderer.setRenderTarget(before)
    }
    return await owner.read(native.texture)
  } finally {
    native.destroy()
  }
}
