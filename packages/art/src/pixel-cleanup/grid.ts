// Grid and sampling adapted from unfake-core (MIT). See ../vendor/unfake/SOURCE.md.
import { boundarySignals } from '../vendor/unfake/cvfree.js'
import { type Image, bounded, packed, paint, square, quantize } from '../pixels/core.ts'
type Grid = { periodX: number; periodY: number; offsetX: number; offsetY: number }
type Bounds = { x: number[]; y: number[] }

// detect/grid.rs. Measure periodic energy in the horizontal and vertical edge profiles.
const turn = 2 * Math.PI
function transform(signal: Float64Array, frequency: number) {
  const cosine = Math.cos(-turn * frequency),
    sine = Math.sin(-turn * frequency)
  let real = 0,
    imaginary = 0,
    x = cosine,
    y = sine
  for (const value of signal) {
    real += x * value
    imaginary += y * value
    const next = x * cosine - y * sine
    y = x * sine + y * cosine
    x = next
  }
  return { magnitude: Math.sqrt(square(real) + square(imaginary)), phase: -Math.atan2(imaginary, real) / turn }
}
function spectrum(signal: Float64Array) {
  let size = 1
  while (size < 8 * signal.length) size *= 2
  const real = new Float64Array(size),
    imaginary = new Float64Array(size)
  real.set(signal)
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1
    while (j & bit) {
      j ^= bit
      bit >>= 1
    }
    j |= bit
    if (i < j) {
      const value = real[i]!
      real[i] = real[j]!
      real[j] = value
    }
  }
  for (let span = 2; span <= size; span *= 2) {
    const cosine = Math.cos(-turn / span),
      sine = Math.sin(-turn / span)
    for (let start = 0; start < size; start += span) {
      let x = 1,
        y = 0
      for (let i = start; i < start + span / 2; i++) {
        const j = i + span / 2
        const a = real[j]! * x - imaginary[j]! * y,
          b = real[j]! * y + imaginary[j]! * x
        real[j] = real[i]! - a
        imaginary[j] = imaginary[i]! - b
        real[i]! += a
        imaginary[i]! += b
        const next = x * cosine - y * sine
        y = x * sine + y * cosine
        x = next
      }
    }
  }
  return real.map((value, i) => Math.sqrt(square(value) + square(imaginary[i]!)))
}
function measureAxis(profile: Float64Array, period: number, prominence = 0) {
  const { phase, magnitude } = transform(profile, 1 / period)
  const total = profile.reduce((sum, value) => sum + value, 0)
  const size = profile.length + 1
  return {
    period,
    offset: ((phase + 1) % 1) * period,
    coherence: total ? magnitude / total : 0,
    prominence,
    integer: Math.abs(size / period - size / Math.round(period)) < 0.5,
  }
}
function estimate(profile: Float64Array) {
  const length = profile.length,
    size = length + 1
  if (length < 16) return
  const mean = profile.reduce((sum, value) => sum + value, 0) / length
  const signal = profile.map((value, i) => (value - mean) * (0.5 - 0.5 * Math.cos((turn * i) / (length - 1))))
  const power = spectrum(signal),
    bins = power.length
  const maximum = bounded(size / 6, 4, 160)
  const low = Math.ceil(bins / maximum),
    high = Math.floor(bins / 2.1)
  let peak = low
  for (let i = low; i <= high; i++) if (power[i]! >= power[peak]!) peak = i
  const top = power[peak]!
  if (!top) return
  const band = power.slice(low, high + 1).toSorted()
  const prominence = top / Math.max(1e-9, band[band.length >> 1]!)
  if (prominence < 5) return
  const coherent = (frequency: number) => transform(profile, frequency).magnitude
  const minimum = 0.75 * coherent(peak / bins)
  let frequency = peak / bins
  for (let i = low; i <= high; i++) {
    const value = power[i]!
    if (value >= 0.8 * top && value >= power[i - 1]! && value >= power[i + 1]! && coherent(i / bins) >= minimum) {
      frequency = i / bins
      break
    }
  }
  function strong(f: number) {
    for (let i = Math.ceil((f - 1.5 / length) * bins); i <= (f + 1.5 / length) * bins; i++)
      if (power[i]! >= 0.3 * top) return true
    return false
  }
  let fundamental = frequency
  for (let divisor = 2; divisor <= frequency * maximum; divisor++) {
    const candidate = frequency / divisor
    if (
      Array.from({ length: divisor - 1 }, (_, i) => (i + 1) * candidate).every(strong) &&
      coherent(candidate) >= 0.75 * coherent(frequency)
    )
      fundamental = candidate
  }
  const harmonics = Array.from({ length: 8 }, (_, i) => i + 1).filter(
    (k) => k * fundamental < 0.5 && strong(k * fundamental),
  )
  const score = (f: number) => harmonics.reduce((sum, k) => sum + transform(signal, k * f).magnitude, 0)
  let best = fundamental,
    radius = 1.5 / length
  for (let iteration = 0; iteration < 6; iteration++) {
    const center = best
    let maximumScore = -1
    for (let i = -16; i <= 16; i++) {
      const candidate = center + (i * radius) / 16,
        value = score(candidate)
      if (value > maximumScore) {
        maximumScore = value
        best = candidate
      }
    }
    radius /= 8
  }
  const count = Math.round(size * best)
  if (count > 0 && Math.abs(size * best - count) < 0.25 && score(count / size) >= 0.97 * score(best))
    best = count / size
  return measureAxis(profile, 1 / best, prominence)
}
function boundaries(size: number, period: number, offset: number) {
  const first = Math.ceil(-offset / period - 0.5)
  const count = Math.ceil((size - offset) / period - 0.5) - first
  return Array.from({ length: count + 1 }, (_, i) => offset + (first + i) * period)
}
function regular(image: Image, grid: Grid) {
  return {
    x: boundaries(image.width, grid.periodX, grid.offsetX),
    y: boundaries(image.height, grid.periodY, grid.offsetY),
  }
}
function gridForScale(image: Image, scale: number) {
  const { col, row } = boundarySignals(image)
  function measure(signal: Float64Array) {
    const cells = signal.length / scale,
      whole = Math.round(cells)
    return measureAxis(signal.subarray(1), whole >= 1 && Math.abs(cells - whole) < 0.25 ? signal.length / whole : scale)
  }
  return gridOf(image, measure(col), measure(row))
}
function gridOf(image: Image, x: ReturnType<typeof measureAxis>, y: ReturnType<typeof measureAxis>) {
  const grid = { periodX: x.period, periodY: y.period, offsetX: x.offset, offsetY: y.offset }
  const bounds = regular(image, grid)
  return { ...grid, cellsX: bounds.x.length - 1, cellsY: bounds.y.length - 1 }
}
function detectGrid(image: Image) {
  const { col, row } = boundarySignals(image)
  const x = estimate(col.subarray(1)),
    y = estimate(row.subarray(1))
  if (!x || !y || (x.integer && y.integer)) return null
  const dct = [x.period, y.period].some((p) => Math.abs(p - 16 / Math.round(16 / p)) < 0.005)
  if (
    Math.min(x.coherence, y.coherence) < (dct ? 0.3 : 0.15) ||
    Math.abs(x.period - y.period) > 0.02 * Math.max(x.period, y.period)
  )
    return null
  return gridOf(image, x, y)
}

// detect/elastic.rs. Dynamic programming on a quarter-pixel lattice favours
// strong edges while penalising changes in the spacing between neighbours.
function fit(profile: Float64Array, period: number, regularAxis: number[]) {
  if (period < 8 || profile.length < 2) return
  const length = profile.length
  const edges = Float64Array.from({ length: length + 1 }, (_, i) =>
    Math.max(profile[i] ?? 0, 0.5 * (profile[i - 1] ?? 0), 0.5 * (profile[i + 1] ?? 0)),
  )
  const scale = Math.max(1e-9, edges.slice(1, length).toSorted()[Math.floor((length - 1) * 0.9)]!)
  const minimum = Math.floor(3 * period),
    maximum = Math.ceil(5.2 * period),
    steps = length * 4
  const penalties = Array.from({ length: maximum + 1 }, (_, step) => square((step / 4 - period) / (0.25 * period)))
  const best = new Float64Array(steps + 2 * maximum + 1).fill(-Infinity)
  const previous = new Int32Array(best.length).fill(-1)
  best.fill(0, 1, maximum + 1)
  let end = steps + maximum
  for (let j = maximum + 1; j < best.length; j++) {
    for (let step = minimum; step <= maximum; step++) {
      const value = best[j - step]! - penalties[step]!
      if (value > best[j]!) {
        best[j] = value
        previous[j] = j - step
      }
    }
    const index = (j - maximum) / 4,
      base = Math.floor(index),
      fraction = index - base
    if (index < length) best[j]! += (edges[base]! * (1 - fraction) + edges[base + 1]! * fraction) / scale
    if (j >= steps + maximum && best[j]! >= best[end]!) end = j
  }
  const fitted: number[] = []
  for (let j = end; j >= 0; j = previous[j]!) fitted.unshift((j - maximum) / 4)
  while (fitted.length > 2 && fitted[0]! + fitted[1]! < 0) fitted.shift()
  while (fitted.length > 2 && fitted.at(-1)! + fitted.at(-2)! >= 2 * length) fitted.pop()
  const capture = (points: number[]) =>
    points.map(Math.round).reduce((sum, i) => sum + (i > 0 && i < length ? edges[i]! : 0), 0)
  return capture(fitted) >= 1.5 * Math.max(1e-9, capture(regularAxis)) ? fitted : undefined
}
function elasticBounds(image: Image, grid: Grid) {
  const { col, row } = boundarySignals(image)
  const base = regular(image, grid)
  const fitX = fit(col, grid.periodX, base.x),
    fitY = fit(row, grid.periodY, base.y)
  if (!fitX && !fitY) return null
  const x = fitX ?? base.x,
    y = fitY ?? base.y
  return { x, y, cellsX: x.length - 1, cellsY: y.length - 1, adapted: [!!fitX, !!fitY] }
}

// downscale.rs. Vote in the inner half of each cell, breaking ties in scan order.
// Never average two palette entries into a colour outside the requested palette.
function spans(points: number[], size: number) {
  return points.slice(1).map((end, i) => {
    const start = points[i]!,
      period = end - start
    const margin = bounded((period - 1) / 2, 0, 0.25 * period)
    const center = bounded(Math.floor((start + end) / 2), 0, size - 1)
    const low = Math.max(0, Math.ceil(start + margin - 0.5)),
      high = Math.min(size - 1, Math.floor(end - margin - 0.5))
    return high >= low ? { low, high } : { low: center, high: center }
  })
}
function downscaleBounds(image: Image, bounds: Bounds): Image {
  const columns = spans(bounds.x, image.width),
    rows = spans(bounds.y, image.height)
  const width = columns.length,
    height = rows.length,
    data = new Uint8ClampedArray(width * height * 4)
  const counts = new Map<number, number>()
  let output = 0
  for (const row of rows)
    for (const column of columns) {
      counts.clear()
      let balance = 0
      for (let y = row.low; y <= row.high; y++)
        for (let x = column.low; x <= column.high; x++) {
          const i = (y * image.width + x) * 4
          if (!image.data[i + 3]) {
            balance--
            continue
          }
          balance++
          const colour = packed(image.data, i)
          counts.set(colour, (counts.get(colour) ?? 0) + 1)
        }
      if (balance > 0) {
        let most = 0
        for (const [colour, count] of counts)
          if (count > most) {
            most = count
            paint(data, output, colour)
          }
      }
      output += 4
    }
  return { width, height, data }
}
function downscaleGrid(image: Image, grid: Grid) {
  return downscaleBounds(image, regular(image, grid))
}

export const operations = { quantize, detectGrid, gridForScale, elasticBounds, downscaleBounds, downscaleGrid }
