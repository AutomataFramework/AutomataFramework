import type { ModernTier } from '../frame/graph.ts'
function capabilities(index: number) {
  const pick = <Value>(...values: [Value, Value, Value, Value]) => values[index]!
  return {
    passes: pick(3, 6, 10, 16),
    smaller: pick(0, 8, 12, 24),
    compute: pick(0, 2, 6, Infinity),
    triangles: pick(150000, 400000, 1000000, 3000000),
    draws: pick(150, 300, 600, 2000),
    figures: pick(4, 8, 16, 32),
    textureMB: pick(96, 192, 384, 1024),
    gpuMB: pick(160, 320, 640, 1536),
    heapMB: pick(120, 160, 256, 512),
    gpuMilliseconds: 11,
  }
}
/** Lists the quality settings for modern rendering tiers. */
export const modernTiers = {
  low: capabilities(0),
  medium: capabilities(1),
  high: capabilities(2),
  ultra: capabilities(3),
} satisfies Record<ModernTier, unknown>
/**
 * Chooses a modern tier for the requested quality and backend.
 * @param quality - Requested quality.
 * @param webgpu - Whether WebGPU is available.
 */
export function modernTier(quality: 1 | 2 | 3, webgpu: boolean) {
  return (['low', 'medium', webgpu ? 'high' : 'medium'] as const)[quality - 1]!
}
