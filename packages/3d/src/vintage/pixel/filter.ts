import { clamp, kind, type ScreenFilter } from '@automataframework/core'
import { pixelSchema } from '../../appearance/pixel.ts'
import type { LookSettings } from '../../appearance/types.ts'
import type { FrameView3D } from '../../render-graph/types.ts'

/** Chooses how Vintage fits its native grid, snaps vertices and interpolates textures. */
export const pixelSettings = kind({
  name: 'pixelFilter3D',
  format: 1,
  path: 'filters/pixel',
  schema: pixelSchema,
})

/** Enlarges a native picture in place in the scene filter list. */
export function pixelFilter(): ScreenFilter {
  return createPixelFilter()
}

export async function openPixelFilter() {
  const { pixelUpscale } = await import('../../shaders/vintage/pixel/upscale.ts')
  return createPixelFilter(pixelUpscale)
}

function createPixelFilter(shader?: ScreenFilter['shader']): ScreenFilter {
  return {
    name: 'pixel',
    space: 'scene',
    settings: pixelSettings,
    open: openPixelFilter,
    get shader() {
      if (!shader) throw Error('Open the pixel filter before rendering.')
      return shader
    },
    features: (value) => (pixelSchema.parse(value).fit === 'sharp' ? ['SHARP'] : []),
    uniforms(_, frame) {
      const { width, height, lines } = frame as FrameView3D
      const rows = clamp(lines || height, 1, height)
      const columns = Math.max(1, Math.round((width * rows) / height))
      const scale = Math.min(width / columns, height / rows)
      const factor = Math.max(1, Math.floor(scale))
      return new Float32Array([columns, rows, width, height, factor])
    },
  }
}

export function vertexGrid(entries: LookSettings['filters']) {
  const entry = entries.find(({ name, on }) => on && name === 'pixel')
  if (!entry) return
  const { snap, warp } = pixelSchema.parse(entry.settings)
  if (snap || warp) return new Float32Array([0, 0, Number(snap), warp])
}
