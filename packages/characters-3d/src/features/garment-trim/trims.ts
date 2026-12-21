import { cosine, normalize3D, sine, subtract3D, type Vector3D } from '@automataframework/core'
import type { Garment3D, Trim3D } from '../outfit-schema/schema.ts'
import {
  applique3D,
  facing,
  gridIndices3D,
  sweep3D,
  type Bound3D,
  type Cloth3D,
  type Mark3D,
  type Paint3D,
  type PatchMesh3D,
} from '../garment-patch/patch.ts'

const turn = 2 * Math.PI
const frame: Mark3D[] = [
  { from: [0.06, 0.05], to: [0.94, 0.05], stitched: true },
  { from: [0.06, 0.95], to: [0.94, 0.95], stitched: true },
  { from: [0.06, 0.05], to: [0.06, 0.95], stitched: true },
  { from: [0.94, 0.05], to: [0.94, 0.95], stitched: true },
]

/** A shallow dome with a raised rim. */
export function button3D(cloth: Cloth3D, at: readonly [number, number], size: number, lift: number, colour: string) {
  const rings = [
    [0.001, 0.75],
    [0.45, 0.7],
    [0.72, 1],
    [0.95, 0.85],
    [1, -0.3],
  ] as const
  const nu = 13
  const vertices = rings.flatMap(([radius, height]) =>
    Array.from({ length: nu }, (_, i) => {
      const angle = (turn * i) / (nu - 1)
      const across = (sine(angle) * radius * size) / 2,
        down = (cosine(angle) * radius * size) / 2
      return cloth.at(at[0] + across / cloth.width, at[1] + down / cloth.height, lift + height * size * 0.22)
    }),
  )
  const paint: Paint3D = {
    weave: 'metal',
    colour: () => colour,
    relief: (_, v) => (v > 0.55 && v < 0.75 ? 0.5 : v < 0.45 ? -0.1 : -0.35),
  }
  return {
    patch: { nu, nv: rings.length, width: size * 2, height: size, detail: 2.4, paint },
    vertices,
    indices: gridIndices3D(nu, rings.length, 0, facing(vertices, nu)),
  }
}

const corner = (value: number) => {
  const magnitude = Math.sqrt(Math.sqrt(Math.abs(value)))
  return value < 0 ? -magnitude : magnitude
}

/** A rounded rectangular frame with a prong across it. */
function buckle3D(
  cloth: Cloth3D,
  at: readonly [number, number],
  size: readonly [number, number],
  tilt: number,
  lift: number,
  colour: string,
): PatchMesh3D[] {
  const nu = 25
  const profile = [
    [0.8, 0],
    [0.84, 1],
    [0.98, 1.15],
    [1.06, 0.8],
    [1.08, 0],
  ] as const
  const vertices = profile.flatMap(([grow, height]) =>
    Array.from({ length: nu }, (_, i) => {
      const angle = (turn * i) / (nu - 1)
      const x = (corner(sine(angle)) * size[0] * grow) / 2,
        y = (corner(cosine(angle)) * size[1] * grow) / 2
      const u = at[0] + (x - y * tilt) / cloth.width,
        v = at[1] + (y + x * tilt) / cloth.height
      return cloth.at(u, v, lift + height * 0.004)
    }),
  )
  const paint: Paint3D = { weave: 'metal', colour: () => colour, relief: (_, v) => 0.6 - 1.6 * Math.abs(v - 0.45) }
  const ring = {
    patch: { nu, nv: profile.length, width: size[0] * 3, height: 0.014, detail: 2.4, paint },
    vertices,
    indices: gridIndices3D(nu, profile.length, 0, facing(vertices, nu)),
  }
  const prong = applique3D(cloth, at, [size[0] * 0.98, 0.005], lift + 0.006, paint, { nu: 4, nv: 2, tilt, detail: 2.4 })
  return [ring, prong]
}

/** Roll a band around the open end of a sleeve or trouser leg. */
function cuff3D(cloths: Cloth3D[], { height, lift }: { height: number; lift: number }, paint: Paint3D) {
  const line: Bound3D[] = [],
    tangents: Vector3D[] = []
  for (const cloth of cloths) {
    const count = cloths.length === 1 ? 29 : cloth.width > 0.2 ? 21 : 9
    for (let i = line.length ? 1 : 0; i < count; i++) {
      const u = i / (count - 1)
      const end = cloth.at(u, 1),
        above = cloth.at(u, 1 - height / cloth.height)
      line.push(end)
      tangents.push(normalize3D(subtract3D(above.point, end.point)))
    }
  }
  const h = height
  return sweep3D(
    line,
    tangents,
    [
      [0.012, -0.006],
      [-0.002, -0.004],
      [-0.005, 0.25 * lift],
      [-0.001, 0.85 * lift],
      [0.12 * h, 1.04 * lift],
      [0.5 * h, 1.02 * lift],
      [0.86 * h, 1.06 * lift],
      [0.99 * h, 0.8 * lift],
      [1.01 * h, 0.2 * lift],
      [0.97 * h, -0.001],
    ],
    paint,
  )
}

const upended = (cloth: Cloth3D): Cloth3D => ({ ...cloth, at: (u, v, lift) => cloth.at(u, 1 - v, lift) })

type Read = (panel: string) => Cloth3D
/** Build every flat trim of a garment. Collars and boots have their own shapes. */
export function trims3D(garment: Garment3D, read: Read): PatchMesh3D[] {
  const { fabric, weave = 'plain' } = garment
  const cloth = (marks: Mark3D[] = frame, colour = fabric.shell): Paint3D => ({ weave, colour: () => colour, marks })
  function pocket(trim: Extract<Trim3D, { kind: 'pocket' }>) {
    // Trunk panels run upwards. Turn them over so a flap always hangs from the top of its pocket.
    const rises = garment.panels.find(({ id }) => id === trim.panel)!.on === 'torso'
    const panel = rises ? upended(read(trim.panel)) : read(trim.panel)
    const at = [trim.at[0], rises ? 1 - trim.at[1] : trim.at[1]] as const
    const [across, down] = trim.size
    const tilt = (trim.tilt ?? 0) * (rises ? -1 : 1)
    const lift = trim.style === 'cargo' ? 0.009 : 0.0035
    if (trim.style === 'welt') return [applique3D(panel, at, trim.size, 0.004, cloth(), { nu: 3, nv: 9, tilt })]
    const body = applique3D(panel, at, trim.size, lift, cloth(), {
      tilt,
      shape: (a, b) => [
        (a - 0.5) * across * (1 - 0.06 * b),
        (b - 0.5) * down * (1 + 0.06 * (1 - 2 * Math.abs(a - 0.5)) * b),
      ],
    })
    if (trim.style === 'patch') return [body]
    const top = [at[0], at[1] - (0.36 * down) / panel.height] as const
    const deep = 0.34 * down
    const flap = applique3D(panel, top, [across * 1.08, deep], lift + 0.004, cloth(), {
      tilt,
      shape: (a, b) => [(a - 0.5) * across * 1.08, (b - 0.5) * deep + 0.3 * deep * b * (1 - 2 * Math.abs(a - 0.5))],
    })
    const button = button3D(panel, [at[0], top[1] + (0.36 * deep) / panel.height], 0.011, lift + 0.004, fabric.trim)
    return trim.style === 'cargo' ? [body, flap] : [body, flap, button]
  }
  function placket({ panel, edge, width, from, to, buttons }: Extract<Trim3D, { kind: 'placket' }>) {
    const base = read(panel)
    const inward = edge === 'u0' ? 1 : -1
    const middle = (from + to) / 2,
      down = Math.abs(to - from) * base.height
    const u = Number(edge === 'u1') + (inward * width) / 2 / base.width - (inward * 0.004) / base.width
    const strip = applique3D(base, [u, middle], [width, down], 0.0035, cloth([frame[2]!, frame[3]!]), { nu: 3, nv: 24 })
    const dots = Array.from({ length: buttons }, (_, i) =>
      button3D(base, [u, from + ((to - from) * (i + 0.45)) / buttons], 0.017, 0.0035, fabric.trim),
    )
    return [strip, ...dots]
  }
  return (garment.trims ?? []).flatMap((trim): PatchMesh3D[] => {
    switch (trim.kind) {
      case 'pocket':
        return pocket(trim)
      case 'placket':
        return placket(trim)
      case 'button':
        return [button3D(read(trim.panel), trim.at, trim.size, trim.lift ?? 0.003, fabric.trim)]
      case 'buckle':
        return buckle3D(read(trim.panel), trim.at, trim.size, trim.tilt ?? 0, trim.lift ?? 0.003, fabric.trim)
      case 'cuff': {
        const cloths = trim.panels.map(read).map((panel) => (trim.edge === 'v0' ? upended(panel) : panel))
        const band = cuff3D(
          cloths,
          trim,
          cloth([
            { from: [0, 0.38], to: [1, 0.38], stitched: true },
            { from: [0, 0.75], to: [1, 0.75], stitched: true },
          ]),
        )
        if (!trim.tab) return [band]
        const [sleeve] = cloths
        const v = 1 - trim.height / 2 / sleeve!.height
        return [
          band,
          applique3D(sleeve!, [trim.tab, v], [0.055, trim.height * 0.62], trim.lift + 0.004, cloth(), { nu: 6, nv: 3 }),
          button3D(sleeve!, [trim.tab + 0.018 / sleeve!.width, v], 0.014, trim.lift + 0.004, fabric.trim),
        ]
      }
      default:
        return []
    }
  })
}
