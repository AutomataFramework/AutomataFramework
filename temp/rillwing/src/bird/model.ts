// The roller: a skinned bird built feather by feather. It flies towards -Z with its right wing towards +X.
import type { FigureMesh, TextureSource } from '@automataframework/3d'
import { type Vector3D, clamp, seededRandom } from '@automataframework/core'

/** Each joint turns about its place in the resting bird, wings spread flat. */
export const joints = [
  { name: 'body', parent: -1, at: [0, 0, 0] },
  { name: 'head', parent: 0, at: [0, 0.035, -0.27] },
  { name: 'tail', parent: 0, at: [0, 0.01, 0.24] },
  { name: 'arm-left', parent: 0, at: [-0.075, 0.055, -0.13] },
  { name: 'fore-left', parent: 3, at: [-0.27, 0.06, -0.1] },
  { name: 'hand-left', parent: 4, at: [-0.5, 0.06, -0.17] },
  { name: 'arm-right', parent: 0, at: [0.075, 0.055, -0.13] },
  { name: 'fore-right', parent: 6, at: [0.27, 0.06, -0.1] },
  { name: 'hand-right', parent: 7, at: [0.5, 0.06, -0.17] },
] as const
const [body, head, tail] = [0, 1, 2]

type Colour = readonly [number, number, number]
const hex = (code: string): Colour => [1, 3, 5].map((at) => Number.parseInt(code.slice(at, at + 2), 16)) as never
const mixed = (from: Colour, to: Colour, share: number) =>
  from.map((value, index) => value + (to[index]! - value) * clamp(share)) as unknown as Colour
const paint = {
  olive: hex('#b98d5a'),
  lilac: hex('#c58fe0'),
  throat: hex('#e6b9e6'),
  crown: hex('#8fc6a0'),
  white: hex('#f4f2e6'),
  black: hex('#1d1a20'),
  belly: hex('#5fd8e6'),
  sky: hex('#3fd0ea'),
  pale: hex('#9be9f2'),
  deep: hex('#2338c8'),
  violet: hex('#4b2fc0'),
  tip: hex('#151a52'),
}

type Corner = {
  at: readonly number[]
  normal: readonly number[]
  uv: readonly number[]
  colour: Colour
  joint: number
  other?: number
  share?: number
}
function builder() {
  const corners: Corner[] = []
  const indices: number[] = []
  const add = (corner: Corner) => corners.push(corner) - 1
  const triangle = (a: number, b: number, c: number) => void indices.push(a, b, c)
  return { corners, indices, add, triangle }
}
type Builder = ReturnType<typeof builder>
/** The picture's left half is one whole vane for quills, with a plain corner. Its right half is short body feathers. */
const plain = [0.02, 0.96] as const

/** The trunk and head: rings along the bird, [z, middle y, half width, half height]. */
const trunk = [
  [-0.3, 0.035, 0.062, 0.062],
  [-0.24, 0.028, 0.076, 0.074],
  [-0.16, 0.012, 0.1, 0.096],
  [-0.06, 0.0, 0.112, 0.108],
  [0.05, 0.0, 0.103, 0.1],
  [0.15, 0.004, 0.078, 0.076],
  [0.24, 0.01, 0.05, 0.046],
  [0.31, 0.012, 0.022, 0.018],
] as const
const skull = [
  [-0.468, 0.036, 0.002, 0.002],
  [-0.455, 0.04, 0.03, 0.03],
  [-0.425, 0.047, 0.052, 0.052],
  [-0.38, 0.05, 0.068, 0.068],
  [-0.33, 0.045, 0.068, 0.068],
  [-0.28, 0.037, 0.064, 0.064],
  [-0.23, 0.03, 0.05, 0.05],
] as const
function lathe(
  made: Builder,
  rows: readonly (readonly number[])[],
  joint: number,
  colour: (up: number, z: number) => Colour,
) {
  const around = 20
  const start = made.corners.length
  for (const [index, [z, middle, wide, high]] of rows.entries()) {
    const before = rows[Math.max(index - 1, 0)]!
    const after = rows[Math.min(index + 1, rows.length - 1)]!
    const taper = (after[2]! - before[2]!) / Math.max(after[0]! - before[0]!, 0.01)
    for (let turn = 0; turn <= around; turn++) {
      const angle = (turn / around) * Math.PI * 2
      const [across, up] = [Math.sin(angle), Math.cos(angle)]
      const far = Math.hypot(1, clamp(taper, -3, 3))
      made.add({
        at: [across * wide!, middle! + up * high!, z!],
        normal: [across / far, up / far, -clamp(taper, -3, 3) / far],
        uv: [0.52 + ((turn * 3) / around / 3) * 0.46, 0.04 + ((z! + 0.5) % 0.9) * 0.9],
        colour: colour(up, z!),
        joint,
      })
    }
  }
  for (let row = 0; row + 1 < rows.length; row++)
    for (let turn = 0; turn < around; turn++) {
      const at = start + row * (around + 1) + turn
      made.triangle(at, at + 1, at + around + 2)
      made.triangle(at, at + around + 2, at + around + 1)
    }
}

type Quill = {
  from: Vector3D
  to: Vector3D
  wide: number
  joint: number
  root: Colour
  end: Colour
  under: Colour
  /** Where along the vane the end colour takes over. */
  turns?: number
  droop?: number
  pointed?: number
}
/** One feather, with a top and an underside, gently bowed. */
function quill(
  made: Builder,
  { from, to, wide, joint, root, end, under, turns = 0.6, droop = 0.02, pointed = 0.5 }: Quill,
) {
  const parts = 5
  const way = { x: to.x - from.x, z: to.z - from.z }
  const far = Math.hypot(way.x, way.z) || 1
  const side = { x: -way.z / far, z: way.x / far }
  for (const top of [true, false]) {
    const start = made.corners.length
    for (let part = 0; part <= parts; part++) {
      const share = part / parts
      const half =
        (wide / 2) *
        (0.55 + 0.45 * Math.min(1, share * 2.5)) *
        (share > 0.7 ? Math.sqrt(1 - ((share - 0.7) / 0.3) ** 2 * (1 - 0.12 / (pointed + 0.12))) : 1)
      const bow = droop * share * share
      for (const across of [-1, 0, 1]) {
        const x = from.x + way.x * share + side.x * half * across
        const z = from.z + way.z * share + side.z * half * across
        const y = from.y + (to.y - from.y) * share - bow - Math.abs(across) * 0.004 + (top ? 0.0015 : -0.0015)
        const colour = top ? mixed(root, end, (share - turns) * 5 + 0.5) : mixed(under, end, (share - turns - 0.1) * 4)
        made.add({
          at: [x, y, z],
          normal: [side.x * across * 0.22, top ? 0.97 : -0.97, side.z * across * 0.22],
          uv: [0.25 + across * 0.23, 0.05 + share * 0.82],
          colour,
          joint,
        })
      }
    }
    for (let part = 0; part < parts; part++)
      for (const across of [0, 1]) {
        const at = start + part * 3 + across
        const cells = [at, at + 1, at + 4, at, at + 4, at + 3] as const
        for (let corner = 0; corner < 6; corner += 3)
          if (top) made.triangle(cells[corner]!, cells[corner + 2]!, cells[corner + 1]!)
          else made.triangle(cells[corner]!, cells[corner + 1]!, cells[corner + 2]!)
      }
  }
}

/** Where the wing's front edge runs, `x` metres out from the middle. */
const lead = (x: number) =>
  x < 0.27 ? -0.17 + (x - 0.075) * 0.05 : x < 0.5 ? -0.16 - (x - 0.27) * 0.32 : -0.235 + (x - 0.5) * 0.16

function wing(made: Builder, side: -1 | 1) {
  const [arm, fore, hand] = side < 0 ? [3, 4, 5] : [6, 7, 8]
  const at = (x: number, y: number, z: number) => ({ x: x * side, y, z })
  const jointAt = (x: number) => (x < 0.27 ? arm : x < 0.5 ? fore : hand)
  // Flight feathers: nine on the arm trail back, the rest on the hand fan out to the tip.
  for (let index = 0; index < 9; index++) {
    const x = 0.11 + index * 0.05
    quill(made, {
      from: at(x, 0.052, lead(x) + 0.07),
      to: at(x + 0.012 * index * 0.5, 0.044, 0.19 - index * 0.004),
      wide: 0.078,
      joint: jointAt(x),
      root: paint.sky,
      end: paint.deep,
      under: paint.pale,
      turns: 0.66,
      droop: 0.018,
      pointed: 0.9,
    })
  }
  for (let index = 0; index < 10; index++) {
    const share = index / 9
    const angle = 0.12 + share ** 1.15 * 1.22
    const long = 0.36 + Math.sin(share * 2.6) * 0.12
    const x = 0.52 + share * 0.09
    quill(made, {
      from: at(x, 0.055 + share * 0.004, lead(x) + 0.055 - share * 0.03),
      to: at(x + Math.sin(angle) * long, 0.05 + share * 0.012, lead(x) + 0.05 + Math.cos(angle) * long - share * 0.05),
      wide: 0.074 - share * 0.016,
      joint: hand,
      root: paint.sky,
      end: share > 0.75 ? paint.tip : paint.deep,
      under: paint.pale,
      turns: 0.42 - share * 0.06,
      droop: 0.012,
      pointed: 0.35,
    })
  }
  // Coverts: three shingled rows that hide the quills' roots.
  for (const [row, { long, lift, wide, count, colours }] of [
    {
      long: 0.17,
      lift: 0.012,
      wide: 0.07,
      count: 17,
      colours: [paint.pale, paint.sky],
    },
    {
      long: 0.115,
      lift: 0.02,
      wide: 0.06,
      count: 19,
      colours: [paint.sky, paint.violet],
    },
    {
      long: 0.07,
      lift: 0.027,
      wide: 0.05,
      count: 21,
      colours: [paint.violet, paint.deep],
    },
  ].entries())
    for (let index = 0; index < count; index++) {
      const share = index / (count - 1)
      const x = 0.085 + share * 0.53
      const slant = share > 0.75 ? (share - 0.75) * 0.32 : 0
      quill(made, {
        from: at(x, 0.052 + lift, lead(x) + 0.004 + row * 0.002),
        to: at(x + slant + 0.008, 0.047 + lift * 0.7, lead(x) + long * (1 - share * 0.18)),
        wide,
        joint: jointAt(x),
        root: colours[1]!,
        end: colours[0]!,
        under: paint.pale,
        turns: 0.5,
        droop: 0.01,
        pointed: 1,
      })
    }
  // The bones' muscle: a rounded front edge from the shoulder to the wrist and out along the hand.
  const start = made.corners.length
  const parts = 16
  for (let part = 0; part <= parts; part++) {
    const x = 0.05 + (part / parts) * 0.62
    const thick = 0.034 * (1 - (part / parts) * 0.68)
    for (let turn = 0; turn <= 8; turn++) {
      const angle = (turn / 8) * Math.PI * 2
      made.add({
        at: [x * side, 0.058 + Math.cos(angle) * thick * 0.8, lead(x) + 0.018 + Math.sin(angle) * thick],
        normal: [0, Math.cos(angle), Math.sin(angle)],
        uv: plain,
        colour: Math.cos(angle) > -0.2 ? paint.violet : paint.sky,
        joint: jointAt(x),
      })
    }
  }
  for (let part = 0; part < parts; part++)
    for (let turn = 0; turn < 8; turn++) {
      const cell = start + part * 9 + turn
      if (side > 0) {
        made.triangle(cell, cell + 10, cell + 1)
        made.triangle(cell, cell + 9, cell + 10)
      } else {
        made.triangle(cell, cell + 1, cell + 10)
        made.triangle(cell, cell + 10, cell + 9)
      }
    }
}

function face(made: Builder) {
  // Beak: two cones, the upper one hooked.
  for (const [drop, long, wide] of [
    [0.004, 0.085, 0.019],
    [-0.012, 0.07, 0.015],
  ] as const) {
    const start = made.corners.length
    for (let part = 0; part <= 4; part++) {
      const share = part / 4
      const thick = wide * Math.sqrt(1 - share) + 0.0008
      for (let turn = 0; turn <= 8; turn++) {
        const angle = (turn / 8) * Math.PI * 2
        made.add({
          at: [
            Math.sin(angle) * thick,
            0.04 + drop + Math.cos(angle) * thick * 0.8 - share * share * 0.012,
            -0.445 - share * long,
          ],
          normal: [Math.sin(angle), Math.cos(angle), -0.3],
          uv: plain,
          colour: paint.black,
          joint: head,
        })
      }
    }
    for (let part = 0; part < 4; part++)
      for (let turn = 0; turn < 8; turn++) {
        const at = start + part * 9 + turn
        made.triangle(at, at + 10, at + 1)
        made.triangle(at, at + 9, at + 10)
      }
  }
  for (const side of [-1, 1]) {
    const start = made.corners.length
    for (let ring = 0; ring <= 5; ring++)
      for (let turn = 0; turn <= 10; turn++) {
        const [tilt, angle] = [(ring / 5) * Math.PI, (turn / 10) * Math.PI * 2]
        const normal = [Math.sin(tilt) * Math.cos(angle), Math.cos(tilt), Math.sin(tilt) * Math.sin(angle)]
        made.add({
          at: [side * 0.052 + normal[0]! * 0.0145, 0.062 + normal[1]! * 0.0145, -0.408 + normal[2]! * 0.0145],
          normal,
          uv: plain,
          colour: normal[1]! > 0.55 && normal[2]! < 0.2 ? paint.white : paint.black,
          joint: head,
        })
      }
    for (let ring = 0; ring < 5; ring++)
      for (let turn = 0; turn < 10; turn++) {
        const at = start + ring * 11 + turn
        made.triangle(at, at + 1, at + 12)
        made.triangle(at, at + 12, at + 11)
      }
  }
}

export function birdMesh(): FigureMesh {
  const made = builder()
  lathe(made, trunk, body, (up, z) => {
    if (up > 0.25) return mixed(paint.crown, paint.olive, (z + 0.27) * 9)
    const under = mixed(paint.lilac, paint.belly, (z + 0.03) * 9)
    return mixed(under, paint.olive, (up - 0.05) * 5)
  })
  lathe(made, skull, head, (up, z) => {
    // A dark line through the eye, white above it, and a pale throat.
    if (z > -0.45 && z < -0.32 && up > 0.12 && up < 0.45) return paint.black
    if (z < -0.31 && up >= 0.45 && up < 0.75) return paint.white
    if (up > 0.4) return paint.crown
    return mixed(paint.throat, paint.lilac, (z + 0.42) * 7)
  })
  face(made)
  for (let index = 0; index < 10; index++) {
    const share = index / 9 - 0.5
    quill(made, {
      from: { x: share * 0.05, y: 0.012 + Math.abs(share) * -0.006, z: 0.22 },
      to: {
        x: share * 0.2,
        y: 0.008 - Math.abs(share) * 0.02,
        z: 0.52 - Math.abs(share) * 0.05,
      },
      wide: 0.05,
      joint: tail,
      root: Math.abs(share) < 0.2 ? paint.olive : paint.sky,
      end: Math.abs(share) < 0.2 ? paint.crown : paint.deep,
      under: paint.pale,
      turns: 0.6,
      droop: 0.004,
      pointed: 0.7,
    })
  }
  for (const side of [-1, 1])
    quill(made, {
      from: { x: side * 0.03, y: 0.01, z: 0.4 },
      to: { x: side * 0.17, y: -0.004, z: 0.86 },
      wide: 0.026,
      joint: tail,
      root: paint.sky,
      end: paint.tip,
      under: paint.sky,
      turns: 0.45,
      droop: 0.012,
      pointed: 0.02,
    })
  wing(made, -1)
  wing(made, 1)
  const { corners, indices } = made
  return {
    kind: 'mesh',
    positions: Float32Array.from(corners.flatMap(({ at }) => at)),
    normals: Float32Array.from(
      corners.flatMap(({ normal: [x, y, z] }) => {
        const far = Math.hypot(x!, y!, z!) || 1
        return [x! / far, y! / far, z! / far]
      }),
    ),
    uvs: Float32Array.from(corners.flatMap(({ uv }) => uv)),
    colors: Uint8Array.from(corners.flatMap(({ colour }) => [...colour, 255])),
    joints: Uint16Array.from(corners.flatMap(({ joint }) => [joint, 0, 0, 0])),
    weights: Float32Array.from(corners.flatMap(() => [1, 0, 0, 0])),
    indices: Uint32Array.from(indices),
    texture: vane(),
  }
}

/** A grey feather that the bird's own colours tint: a pale shaft with barbs that slant away from it. */
function vane(): TextureSource {
  const size = 256
  const random = seededRandom(5)
  const bytes = new Uint8Array(size * size * 4)
  const lines = Array.from({ length: 64 }, () => random())
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [u, v] = [(x / size) * 2, y / size]
      let light: number
      if (u < 1) {
        const out = Math.abs(u - 0.5) * 2
        const barb = lines[Math.floor((((v - out * 0.16) * 64) % 64) + 64) % 64]!
        light = 0.8 + barb * 0.2 - out * 0.1 + (out > 0.9 ? -0.16 : 0)
        if (out < 0.045) light = 0.62
        if (u < 0.09 && v > 0.9) light = 0.95
      } else {
        // Rows of small rounded feathers, each darker where the next one covers it.
        const row = v * 34
        const across = (u - 1) * 18 + (Math.floor(row) % 2) * 0.5
        const bow = (row % 1) - 1.15 * ((across % 1) - 0.5) ** 2
        light = 0.86 + 0.14 * clamp(bow * 1.4 + 0.25)
      }
      bytes.set([light * 255, light * 255, light * 255, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, bytes }
}
