const limit = 2048
const gutter = 2
type Span = { id: string; region: string; uv: number[] }
function measure(span: Span) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let index = 0; index < span.uv.length; index += 2) {
    const u = span.uv[index]!,
      v = span.uv[index + 1]!
    left = Math.min(left, u)
    right = Math.max(right, u)
    bottom = Math.min(bottom, v)
    top = Math.max(top, v)
  }
  return { ...span, left, bottom, width: right - left, height: top - bottom }
}
function shelves(spans: ReturnType<typeof measure>[], density: number) {
  const charts = []
  let x = 0,
    y = 0,
    row = 0
  for (const span of spans) {
    const width = Math.ceil(span.width * density) + 2 * gutter,
      height = Math.ceil(span.height * density) + 2 * gutter
    if (x + width > limit) {
      y += row
      x = row = 0
    }
    if (width > limit || y + height > limit) return
    const lightmapUV = span.uv.map(
      (value, index) =>
        (gutter + (index % 2 ? y + (value - span.bottom) * density : x + (value - span.left) * density)) / limit,
    )
    charts.push({ id: span.id, x, y, width, height, lightmapUV })
    x += width
    row = Math.max(row, height)
  }
  return charts
}
/**
 * Packs surface charts into regional lightmap atlases.
 * @param spans - Surface spans to unwrap.
 * @param far - Regions treated as distant.
 */
export function unwrapLightmaps(spans: Span[], far: readonly string[] = []) {
  const notices: string[] = []
  const atlases = [...new Set(spans.map((span) => span.region))].map((region) => {
    const pieces = spans
      .filter((span) => span.region === region)
      .map(measure)
      .toSorted((a, b) => b.height - a.height || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    let density = far.includes(region) ? 8 : 16
    let charts = shelves(pieces, density)
    while (!charts) {
      if (density < 1 / 65536) throw new Error('Too many lightmap charts in ' + region)
      density /= 2
      notices.push('Reduced ' + region + ' to ' + density + ' texels per metre.')
      charts = shelves(pieces, density)
    }
    return { region, density, size: limit, charts }
  })
  return { atlases, notices }
}
