import { add3D, clamp, scale3D, type Vector3D } from '@automataframework/core'
import { readRgba } from '@automataframework/3d/bake'
import { compose, transform } from '@automataframework/3d/scene'
import { point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'

export function cardStrip(indices: number[], start: number, rows: number, columns: number) {
  for (let row = 1; row < rows; row++)
    for (let column = 1; column < columns; column++) {
      const end = start + row * columns + column
      const above = end - columns
      indices.push(above - 1, end, above, above - 1, end - 1, end)
    }
}

// Project the painted lid onto the front of the reference face. The same barycentric
// coordinates on the sculpted triangle carry the lashes through changes of eye shape.
function lidPoint(body: BodyMesh, faces: number[], x: number, y: number) {
  const { reference } = body.faceFrame
  let front = -Infinity
  let point: { position: Vector3D; u: number; v: number } | undefined
  for (const i of faces) {
    const a = 3 * body.indices[i]!,
      b = 3 * body.indices[i + 1]!,
      c = 3 * body.indices[i + 2]!
    const u = reference[b]! - reference[a]!,
      v = reference[b + 1]! - reference[a + 1]!
    const w = reference[c]! - reference[a]!,
      h = reference[c + 1]! - reference[a + 1]!
    const area = u * h - v * w
    if (!area) continue
    const dx = x - reference[a]!,
      dy = y - reference[a + 1]!
    const second = (dx * h - dy * w) / area,
      third = (dy * u - dx * v) / area
    const first = 1 - second - third
    if (first < 0 || second < 0 || third < 0) continue
    const depth = first * reference[a + 2]! + second * reference[b + 2]! + third * reference[c + 2]!
    if (depth <= front) continue
    front = depth
    const corner = (offset: number, weight: number) => scale3D(point3D(body.positions, offset), weight)
    const uv = (axis: number) =>
      first * body.coordinates[(a / 3) * 2 + axis]! +
      second * body.coordinates[(b / 3) * 2 + axis]! +
      third * body.coordinates[(c / 3) * 2 + axis]!
    point = { position: add3D(corner(a, first), add3D(corner(b, second), corner(c, third))), u: uv(0), v: uv(1) }
  }
  return point
}

type Project = (x: number, y: number) => ReturnType<typeof lidPoint>
const columns = 9
const scanLimit = 75
const skins = new WeakMap<Uint8Array, ReturnType<typeof readRgba>>()

// Authoring builds the atlas immediately after fitting the lashes to the same skin.
export function skinForAtlas(bytes: Uint8Array) {
  const skin = skins.get(bytes)
  if (!skin) return readRgba(bytes)
  skins.delete(bytes)
  return skin
}

// Scan in millimetres on the unsculpted head. The dark upper line defines the
// eye span. Include the neutral sclera as well as the iris at the lower edge.
function margins(project: Project, texture: ReturnType<typeof readRgba> | undefined, opening: number) {
  if (!texture)
    return Array.from({ length: columns }, (_, i) => {
      const t = (2 * i) / (columns - 1) - 1
      const rise = 0.38 * opening * (1 - t * t)
      return { x: 43 + 18 * t, upper: 3 + rise, lower: 3 - rise }
    })
  const { width, height, pixels } = texture
  const sample = (x: number, y: number) => {
    const point = project(x, y)
    if (!point) return
    const at = 4 * (Math.floor(point.v * height) * width + Math.floor(point.u * width))
    if (pixels[at + 3]) return { red: pixels[at]!, green: pixels[at + 1]!, blue: pixels[at + 2]! }
  }
  const edges: { x: number; upper: number; lower: number }[] = []
  for (let x = 15; x <= scanLimit; x++) {
    const skin = sample(x, -14)
    let upper = -Infinity,
      lower = Infinity
    for (let y = -11; y <= 20; y++) {
      const colour = sample(x, y)
      if (!colour) continue
      const { red, green, blue } = colour
      if (!skin) {
        // Transparent skin reserves dye space around the painted eye.
        lower = Math.min(lower, y)
        upper = y
        continue
      }
      if (red < 0.36 * skin.red && green < 0.34 * skin.green) upper = y
      if (red < 0.61 * skin.red || (blue > skin.blue && red - blue < 0.45 * (skin.red - skin.blue)))
        lower = Math.min(lower, y)
    }
    if (upper - lower >= 4) edges.push({ x, upper, lower })
  }
  if (edges.length < 3) return []
  const first = edges[0]!.x,
    last = edges.at(-1)!.x
  return Array.from({ length: columns }, (_, i) => {
    const x = first + ((last - first) * i) / (columns - 1)
    const near = edges.filter((edge) => Math.abs(edge.x - x) <= 3)
    if (!near.length)
      near.push(edges.reduce((best, edge) => (Math.abs(edge.x - x) < Math.abs(best.x - x) ? edge : best)))
    const mean = (key: 'upper' | 'lower') => near.reduce((sum, edge) => sum + edge[key], 0) / near.length
    return { x, upper: mean('upper') - 1, lower: mean('lower') + 0.5 }
  })
}

export function lashes3D(
  body: BodyMesh,
  append: (point: Vector3D, normal: Vector3D, u: number, v: number) => void,
  finish: (rows: number, columns: number) => void,
) {
  const { centre, nose, eye } = body.landmarks
  const { reference } = body.faceFrame
  const bytes = body.material.texture?.bytes
  const texture = bytes && (skins.get(bytes) ?? readRgba(bytes))
  if (bytes && texture) skins.set(bytes, texture)
  const centreY = (nose + eye) / 1000
  const columnOf = (x: number) => Math.round(x * 1000 - centre) + scanLimit
  const faces = Array.from({ length: 2 * scanLimit + 1 }, () => [] as number[])
  for (let i = 0; i < body.indices.length; i += 3) {
    const a = 3 * body.indices[i]!,
      b = 3 * body.indices[i + 1]!,
      c = 3 * body.indices[i + 2]!
    if (Math.min(reference[a + 1]!, reference[b + 1]!, reference[c + 1]!) > centreY + 0.021) continue
    if (Math.max(reference[a + 1]!, reference[b + 1]!, reference[c + 1]!) < centreY - 0.015) continue
    const low = columnOf(Math.min(reference[a]!, reference[b]!, reference[c]!))
    const high = columnOf(Math.max(reference[a]!, reference[b]!, reference[c]!))
    if (high < 0 || low >= faces.length) continue
    const first = clamp(low, 0, faces.length - 1)
    const last = clamp(high, 0, faces.length - 1)
    for (let x = first; x <= last; x++) faces[x]!.push(i)
  }
  const { headScale, turn } = body.faceFrame
  const rotation = compose({ x: 0, y: 0, z: 0 }, turn)
  const forward = transform(rotation, { x: 0, y: 0, z: 1 }, 0)
  for (const side of [-1, 1]) {
    const project: Project = (x, y) => {
      const horizontal = (centre + side * x) / 1000
      return lidPoint(body, faces[columnOf(horizontal)]!, horizontal, centreY + y / 1000)
    }
    const curve = margins(project, texture, body.skinPaint.lid.opening)
    // A transparent dye mask may contain only a highlight and no lid at all.
    // Keep the four ordered strips but sample the clear margin for an unpainted eye.
    const painted = curve.length > 0
    if (!painted) for (let i = 0; i < columns; i++) curve.push({ x: 25 + 4.5 * i, upper: 3, lower: 3 })
    for (const lid of [1, -1]) {
      const roots = curve.map(({ x, upper, lower }) => project(x, lid > 0 ? upper : lower)?.position)
      if (roots.some((root) => !root)) continue
      for (const row of [0, 1])
        for (const [column, root] of roots.entries()) {
          const u = column / (columns - 1)
          const length = row * (lid > 0 ? 0.0054 : 0.0021) * (0.1 + 3.6 * u * (1 - u))
          const lift = transform(
            rotation,
            {
              x: side * 0.35 * u * length,
              y: (lid > 0 ? 0.45 : -0.14) * length,
              z: 0.00045 + (lid > 0 ? 0.85 : 0.95) * length,
            },
            0,
          )
          append(add3D(root!, scale3D(lift, headScale)), forward, painted ? u : 0, row)
        }
      finish(2, columns)
    }
  }
}
