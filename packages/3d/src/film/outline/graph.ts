/** Names a modern rendering quality tier. */
type ModernTier = 'low' | 'medium' | 'high' | 'ultra'
export type FilmTier = ModernTier
/**
 * Constructs a modern render graph for a quality tier.
 * @param tier - Pass quality to use.
 * @param options - Graph configuration.
 */
export function renderGraph(tier: ModernTier, options: { photo?: boolean; fade?: boolean; readDepth?: boolean } = {}) {
  const low = tier === 'low',
    high = !low && tier !== 'medium'
  const full = low
    ? ['forward', 'present']
    : ['forward', ...(high ? ['ambient-occlusion'] : []), 'colour-copy', 'clear-and-water', 'temporal-aa', 'composite']
  const photo = options.photo ?? high
  if ((options.fade ?? true) && (high || !photo)) full.push('fade')
  if (photo) full.push('photo')
  const levels = tier === 'ultra' ? 6 : high ? 4 : low ? 0 : 3
  const bloom = Array.from({ length: levels }, (_, i) => i + 1)
  const smaller = low
    ? []
    : [
        ...bloom.map((i) => 'bloom-down-' + i),
        ...bloom.toReversed().map((i) => 'bloom-up-' + i),
        ...(high ? ['blur-x', 'blur-y'] : ['exposure']),
      ]
  const formats: GPUTextureFormat[] = low
    ? ['rgba8unorm', 'rgba8unorm']
    : ['rgba16float', 'rg16float', high ? 'rgba16float' : 'rgba8unorm', 'rgba8unorm']
  return {
    tier,
    full,
    smaller,
    compute: low ? [] : ['light-clusters'],
    cascades: { low: 1, medium: 2, high: 3, ultra: 4 }[tier],
    formats,
    loadOp: 'clear',
    depthStoreOp: options.readDepth || !low ? 'store' : 'discard',
  } as const
}
