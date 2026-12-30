import { clamp, kind, type ScreenFilter } from '@automataframework/core'
import { pixelSchema } from '../../appearance/pixel.ts'
import type { LookSettings } from '../../appearance/types.ts'
import type { FrameView3D } from '../../render-graph/types.ts'

/** Choose fullscreen nearest, centred whole pixels or sharp bilinear scaling, vertex snap and texture warp. */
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
    features(settings) {
      const { fit } = pixelSchema.parse(settings)
      return fit === 'sharp' ? ['SHARP'] : fit === 'whole' ? ['WHOLE'] : []
    },
    uniforms(settings, frame) {
      const { fit } = pixelSchema.parse(settings)
      const { width, height, lines } = frame as FrameView3D
      const rows = clamp(lines || height, 1, height)
      const across = (width * rows) / height
      // Rounding up can cost a whole scale step when the rows fit exactly.
      const columns = Math.max(1, fit === 'whole' ? Math.floor(across) : Math.round(across))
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
