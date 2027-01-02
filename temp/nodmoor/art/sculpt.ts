// A small sculptor for pixel figures. A figure is a handful of round shapes, turned to face five ways and painted with
// few colours, ink edges and hand-placed marks, so every step and every turn agree with each other.

export type Picture = { width: number; height: number; rgba: Uint8Array }

export type Point = readonly [number, number, number]
/** Dark to light. */
export type Ramp = readonly [string, string, string, string]
export type Part = {
  ink: Ramp | ((point: Point) => Ramp)
  /** Lights up by itself. Goes on its own sheet as well. */
  glows?: boolean
  /** Parts with the same skin get no line between them. */
  skin?: string
  /** Nothing of the part goes below this height, which gives cloth a hem. */
  hem?: number
} & (
  | { shape: 'ball'; at: Point; size: Point; lean?: number }
  | { shape: 'limb'; from: Point; to: Point; wide: readonly [number, number] }
  | { shape: 'box'; at: Point; size: Point; round: number }
)
/** A few pixels put down by hand where a point of the figure shows. */
export type Mark = { at: Point; faces?: Point; rows: readonly string[]; inks: Record<string, string>; glows?: boolean }
export type Pose = { parts: readonly Part[]; marks?: readonly Mark[] }

const tilt = 0.3
const [tiltSin, tiltCos] = [Math.sin(tilt), Math.cos(tilt)]
const edge = '#17121f'
const light = unit([-0.45, 0.72, 0.55])

function unit([x, y, z]: Point): Point {
  const far = Math.hypot(x, y, z) || 1
  return [x / far, y / far, z / far]
}
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const bytes = (colour: string) => [1, 3, 5].map((from) => parseInt(colour.slice(from, from + 2), 16))

function gap(part: Part, point: Point): number {
  const whole = wholeGap(part, point)
  return part.hem === undefined ? whole : Math.max(whole, part.hem - point[1])
}
function wholeGap(part: Part, point: Point): number {
  if (part.shape === 'limb') {
    const [along, from] = [minus(part.to, part.from), minus(point, part.from)]
    const share = Math.max(0, Math.min(1, dot(from, along) / (dot(along, along) || 1)))
    const off = minus(from, [along[0] * share, along[1] * share, along[2] * share])
    return Math.hypot(...off) - (part.wide[0] + (part.wide[1] - part.wide[0]) * share)
  }
  let [x, y, z] = minus(point, part.at)
  if (part.shape === 'box') {
    const [a, b, c] = [
      Math.abs(x) - part.size[0] + part.round,
      Math.abs(y) - part.size[1] + part.round,
      Math.abs(z) - part.size[2] + part.round,
    ]
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)) - part.round
  }
  if (part.lean) {
    const [sin, cos] = [Math.sin(part.lean), Math.cos(part.lean)]
    ;[x, y] = [x * cos + y * sin, y * cos - x * sin]
  }
  const [a, b, c] = part.size
  const near = Math.hypot(x / a, y / b, z / c)
  return (near * (near - 1)) / (Math.hypot(x / a / a, y / b / b, z / c / c) || 1e-6)
}

type Seen = { part: Part; deep: number; normal: Point; ink: Ramp }
export type Sheet = { picture: Picture; normal: Picture; glow?: Picture }
export const blank = (width: number, height: number): Picture => ({
  width,
  height,
  rgba: new Uint8Array(width * height * 4),
})

/** Paints a row of square cells. `frames` holds one pose and one turn, in radians, for each. The feet stand at `foot`. */
export function sculpt(size: number, foot: number, frames: readonly { pose: Pose; turn: number }[]): Sheet {
  const wide = size * frames.length
  const sheet = { picture: blank(wide, size), normal: blank(wide, size), glow: blank(wide, size) }
  let glowing = false
  for (const [frame, { pose, turn }] of frames.entries()) {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    // From the page back to the figure: undo the tilt, then the turn.
    const place = (right: number, up: number, near: number): Point => {
      const [y, z] = [up * tiltCos + near * tiltSin, near * tiltCos - up * tiltSin]
      return [right * cos - z * sin, y, right * sin + z * cos]
    }
    const show = ([x, y, z]: Point): Point => {
      const [right, front] = [x * cos + z * sin, z * cos - x * sin]
      return [right, y * tiltCos - front * tiltSin, y * tiltSin + front * tiltCos]
    }
    const back = place(0, 0, 1)
    const seen: (Seen | undefined)[] = Array.from({ length: size * size })
    const nearest = (point: Point) => {
      let [best, found] = [Infinity, pose.parts[0]!]
      for (const part of pose.parts) {
        const far = gap(part, point)
        if (far < best) [best, found] = [far, part]
      }
      return [best, found] as const
    }
    for (let row = 0; row < size; row += 1)
      for (let column = 0; column < size; column += 1) {
        const [right, up] = [column + 0.5 - size / 2, foot - row - 0.5]
        let near = size
        for (let march = 0; march < 60 && near > -size; march += 1) {
          const [far, part] = nearest(place(right, up, near))
          if (far < 0.08) {
            const point = place(right, up, near)
            const slope = (dx: number, dy: number, dz: number) =>
              gap(part, [point[0] + dx, point[1] + dy, point[2] + dz]) -
              gap(part, [point[0] - dx, point[1] - dy, point[2] - dz])
            const normal = show(unit([slope(0.2, 0, 0), slope(0, 0.2, 0), slope(0, 0, 0.2)]))
            const ink = typeof part.ink === 'function' ? part.ink(point) : part.ink
            seen[row * size + column] = { part, deep: near, normal, ink }
            break
          }
          near -= Math.max(far * 0.8, 0.12)
        }
      }
    const put = (picture: Picture, row: number, column: number, colour: readonly number[]) =>
      picture.rgba.set([...colour, 255], (row * wide + frame * size + column) * 4)
    for (let row = 0; row < size; row += 1)
      for (let column = 0; column < size; column += 1) {
        const here = seen[row * size + column]
        const beside = (
          [
            [0, -1],
            [0, 1],
            [-1, 0],
            [1, 0],
          ] as const
        ).map(([dy, dx]) =>
          row + dy < 0 || row + dy >= size || column + dx < 0 || column + dx >= size
            ? undefined
            : seen[(row + dy) * size + column + dx],
        )
        if (!here) {
          const inner = beside.find((one) => one && !one.part.glows)
          if (!inner) continue
          // The line round a figure is its own colour gone nearly black, so that it sits in the picture and not on it.
          const own = bytes(inner.ink[0])
          put(
            sheet.picture,
            row,
            column,
            bytes(edge).map((value, channel) => Math.round(value * 0.45 + own[channel]! * 0.42)),
          )
          put(sheet.normal, row, column, [128, 128, 255])
          continue
        }
        const { part, deep, normal, ink } = here
        const lit = dot(normal, light)
        let step = lit > 0.78 ? 3 : lit > 0.3 ? 2 : lit > -0.15 ? 1 : 0
        const skin = part.skin ?? part
        if (beside.some((one) => one && one.deep - deep > 1.6 && (one.part.skin ?? one.part) !== skin)) step = 0
        const colour = bytes(ink[step]!)
        put(sheet.picture, row, column, colour)
        put(sheet.normal, row, column, [normal[0], normal[1]].map((way) => 128 + Math.round(way * 78)).concat(255))
        if (!part.glows) continue
        glowing = true
        put(sheet.glow, row, column, colour)
      }
    for (const { at, faces = [0, 0, 1] as Point, rows, inks, glows } of pose.marks ?? []) {
      if (dot(unit(faces), back) < 0.12) continue
      const [right, up, near] = show(at)
      const [column, row] = [
        Math.round(size / 2 + right - rows[0]!.length / 2),
        Math.round(foot - up - rows.length / 2),
      ]
      const under = seen[Math.floor(foot - up) * size + Math.floor(size / 2 + right)]
      if (under && under.deep > near + 2.2) continue
      for (const [y, line] of rows.entries())
        for (const [x, key] of [...line].entries()) {
          if (key === '.' || !seen[(row + y) * size + column + x]) continue
          put(sheet.picture, row + y, column + x, bytes(inks[key]!))
          if (!glows) continue
          glowing = true
          put(sheet.glow, row + y, column + x, bytes(inks[key]!))
        }
    }
  }
  return glowing ? sheet : { picture: sheet.picture, normal: sheet.normal }
}

/** The eight ways round, an eighth of a turn each. 0 looks at us, 2 to our right, 4 away and 6 to our left. */
const turns = [0, 1, 2, 3, 4, 5, 6, 7].map((step) => (step * Math.PI) / 4)
export const allWays = (poses: readonly Pose[]) => turns.flatMap((turn) => poses.map((pose) => ({ pose, turn })))
