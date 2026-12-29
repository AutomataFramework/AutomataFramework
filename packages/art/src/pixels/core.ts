export type Image = { width: number; height: number; data: Uint8ClampedArray }

// Linear sRGB and Oklab (Björn Ottosson). Use fixed iterations and arithmetic so the
// rounding of pow and cbrt in different engines cannot affect a palette decision.
const linear = Array.from({ length: 256 }, (_, i) => {
  const value = i / 255
  if (value <= 0.04045) return value / 12.92
  const base = (value + 0.055) / 1.055
  let root = 1
  for (let step = 0; step < 12; step++) root = (4 * root + base / (root * root * root * root)) / 5
  return base * base * root * root
})
function cubeRoot(value: number) {
  if (value === 0) return 0
  let root = 1
  while (root * root * root > 8 * value) root *= 0.5
  for (let step = 0; step < 7; step++) root = (2 * root + value / (root * root)) / 3
  return root
}
type Lab = [number, number, number]
function lab(rgb: number): Lab {
  const red = linear[rgb >> 16]!,
    green = linear[(rgb >> 8) & 255]!,
    blue = linear[rgb & 255]!
  const long = cubeRoot(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = cubeRoot(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = cubeRoot(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ]
}
// Art is dependency-free below the framework's maths layer.
export const bounded = (value: number, minimum: number, maximum: number) =>
  value < minimum ? minimum : value > maximum ? maximum : value
export const square = (value: number) => value * value
const distance = (a: Lab, b: Lab) => square(a[0] - b[0]) + square(a[1] - b[1]) + square(a[2] - b[2])
export const packed = (data: Uint8ClampedArray, i: number) => (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!
export function paint(data: Uint8ClampedArray, i: number, rgb: number) {
  data[i] = rgb >> 16
  data[i + 1] = (rgb >> 8) & 255
  data[i + 2] = rgb & 255
  data[i + 3] = 255
}

// Wu, Efficient Statistical Computations for Optimal Color Quantization.
// Sparse histogram of occupied bins. Build prefix moments along each axis of
// the box being split instead of storing a dense three-dimensional prefix table.
type Moment = { weight: number; sum: Lab; squares: number }
type Bin = Moment & { position: Lab; colour: number }
const empty = (): Moment => ({ weight: 0, sum: [0, 0, 0], squares: 0 })
function add(total: Moment, item: Moment) {
  total.weight += item.weight
  total.squares += item.squares
  for (let axis = 0; axis < 3; axis++) total.sum[axis]! += item.sum[axis]!
}
function box(bins: Bin[]) {
  const total = empty()
  for (const bin of bins) add(total, bin)
  const variance = bins.length > 1 ? total.squares - distance(total.sum, [0, 0, 0]) / total.weight : 0
  return { bins, total, variance }
}
function split({ bins, total }: ReturnType<typeof box>) {
  let best = -1,
    axis = 0,
    cut = 0
  for (let direction = 0; direction < 3; direction++) {
    const slices = Array.from({ length: 64 }, empty)
    for (const bin of bins) add(slices[bin.position[direction]!]!, bin)
    const left = empty()
    for (const [index, slice] of slices.entries()) {
      if (!slice.weight) continue
      add(left, slice)
      if (left.weight === total.weight) break
      const score =
        distance(left.sum, [0, 0, 0]) / left.weight + distance(total.sum, left.sum) / (total.weight - left.weight)
      if (score > best) {
        best = score
        axis = direction
        cut = index
      }
    }
  }
  return [box(bins.filter((bin) => bin.position[axis]! <= cut)), box(bins.filter((bin) => bin.position[axis]! > cut))]
}
function histogram(image: Image) {
  const bins = new Map<number, Bin>()
  const indices = new Uint32Array(image.width * image.height)
  const { data } = image
  let point: Lab = [0, 0, 0]
  let previous = -1,
    key = 0
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const colour = packed(data, i)
    if (colour !== previous) {
      point = lab(colour)
      const position: Lab = point.map((value, axis) =>
        bounded(Math.floor(64 * (axis ? value * 1.5 + 0.5 : value)), 0, 63),
      ) as Lab
      key = (position[0] << 12) | (position[1] << 6) | position[2]
      if (!bins.has(key)) bins.set(key, { ...empty(), position, colour })
      previous = colour
    }
    const bin = bins.get(key)!
    indices[i / 4] = key
    // Accumulate the original Oklab moments, without rounding samples to bin centres.
    bin.weight++
    for (let channel = 0; channel < 3; channel++) {
      bin.sum[channel]! += point[channel]!
      bin.squares += square(point[channel]!)
    }
  }
  return { bins, indices }
}
// Convert a box centroid back through the same sRGB table, clipping to gamut.
function srgbChannel(value: number) {
  let low = 0,
    high = 255
  while (low < high) {
    const middle = (low + high) >> 1
    if (value > (linear[middle]! + linear[middle + 1]!) / 2) low = middle + 1
    else high = middle
  }
  return low
}
const cube = (value: number) => value * value * value
function centroid({ sum, weight }: Moment) {
  const light = sum[0] / weight,
    a = sum[1] / weight,
    b = sum[2] / weight
  const long = cube(light + 0.3963377774 * a + 0.2158037573 * b)
  const medium = cube(light - 0.1055613458 * a - 0.0638541728 * b)
  const short = cube(light - 0.0894841775 * a - 1.291485548 * b)
  const red = srgbChannel(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short)
  const green = srgbChannel(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short)
  const blue = srgbChannel(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short)
  return (red << 16) | (green << 8) | blue
}
function wu(image: Image, limit: number) {
  const { bins, indices } = histogram(image)
  const boxes = [box([...bins.values()])]
  while (boxes.length < limit) {
    let largest = 0
    for (let i = 1; i < boxes.length; i++) if (boxes[i]!.variance > boxes[largest]!.variance) largest = i
    if (boxes[largest]!.variance <= 0) break
    boxes.splice(largest, 1, ...split(boxes[largest]!))
  }
  for (const group of boxes) {
    if (!group.total.weight) continue
    const colour = centroid(group.total)
    for (const bin of group.bins) bin.colour = colour
  }
  for (let i = 0; i < image.data.length; i += 4)
    if (image.data[i + 3]) paint(image.data, i, bins.get(indices[i / 4]!)!.colour)
}
export function quantize(image: Image, maxColors: number, fixedPalette?: readonly string[] | null) {
  const { data } = image
  const palette = fixedPalette?.map((hex) => {
    const colour = Number.parseInt(hex.slice(1), 16)
    return { colour, point: lab(colour) }
  })
  const nearest = new Map<number, number>()
  const used = new Set<number>()
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const rgb = packed(data, i)
    if (palette) {
      let choice = nearest.get(rgb)
      if (choice === undefined) {
        const point = lab(rgb)
        choice = palette.reduce((a, b) => (distance(point, b.point) < distance(point, a.point) ? b : a)).colour
        if (nearest.size < 65536) nearest.set(rgb, choice)
      }
      paint(data, i, choice)
      used.add(choice)
    } else if (used.size <= maxColors) used.add(rgb)
  }
  if (used.size > maxColors) {
    if (palette)
      throw Error('The nearest palette colours exceed maxColours. Raise the limit or supply a smaller palette.')
    wu(image, maxColors)
    used.clear()
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) used.add(packed(data, i))
  }
  return { quantized: image, colorsUsed: used.size, palette: [...used] }
}
