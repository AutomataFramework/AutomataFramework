export { surfaceMaterial3D as vintageMaterial3D, surfaceMaterials3D as vintageMaterials3D } from '../../index.ts'
// Centre and inverse half-extents in metre UVs, shared by every triangle of a luminous panel.
export function glowRegion3D(uv: Float32Array) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let i = 0; i < uv.length; i += 2) {
    left = Math.min(left, uv[i]!)
    right = Math.max(right, uv[i]!)
    bottom = Math.min(bottom, uv[i + 1]!)
    top = Math.max(top, uv[i + 1]!)
  }
  return [(left + right) / 2, (bottom + top) / 2, 2 / (right - left || 1), 2 / (top - bottom || 1)]
}

// Use the same integer lattice on both devices. Filter out detail below a pixel.
