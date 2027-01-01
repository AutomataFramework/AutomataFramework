import type { LookFeatures } from './features.ts'
import type { LookSettings } from '../../appearance/types.ts'

export function geometryGrid(
  { vertexSnap, affineWarp, shading, ditherFades }: LookFeatures,
  look: LookSettings,
  secondary: boolean,
) {
  const native = look.vertexSnap === undefined
  const legacy = native && look.affineWarp === undefined && shading !== 'physical'
  const snap = native && secondary ? 0 : vertexSnap
  const warp = look.affineWarp === undefined && secondary ? 0 : affineWarp
  const pixelGrid = new Float32Array([0, 0, snap, warp])
  const flags = [...(snap ? ['VERTEX_SNAP'] : []), ...(warp ? ['AFFINE_WARP'] : [])]
  return {
    ditherFades,
    blendFades: look.ditherFades === false,
    snap: !!snap,
    update(width: number, height: number) {
      pixelGrid.set(native ? [width, height] : [Math.round((width * snap) / height), snap])
    },
    flags(source: readonly string[]) {
      if (legacy) return flags.length && source.includes('PIXEL_GRID') ? ['PIXEL_GRID'] : []
      return flags
    },
    inputs: { pixelGrid, vertexGrid: pixelGrid.subarray(0, 2), affineShare: warp },
  }
}

export type GeometryGrid = ReturnType<typeof geometryGrid>
