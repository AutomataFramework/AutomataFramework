import { add3D, clamp, sine, subtract3D, length3D, type Vector3D } from '@automataframework/core'
import { landmarks3D, type BodyMesh, type fitGarment3D } from '../garment-fit/garment-fit.ts'
import { garmentPanels3D } from '../garment-panels/panels.ts'
import type { Garment3D, Panel3D } from '../outfit-schema/schema.ts'
import { mannequin3D, type Mannequin3D } from '../garment-envelope/mannequin.ts'
import { noise } from '../garment-pattern/weave.ts'
import { mix3D, smooth } from '../cloth-tube/tube.ts'
import { sling3D } from './sling.ts'
import { last3D } from '../boot-last/last.ts'
import { clothWeights3D, type Place3D } from '../garment-bind/bind.ts'

type Station = { level: number; ease: number; turn: readonly [number, number] }
type Sample = { point: Vector3D; place: Place3D; ease: number; crease: number }

const near = (distance: number) => 1 / (1 + distance * distance * distance * distance)

/** Soft broken folds gather at the elbow and knee and stack above a cuff. Returns 0 to 1. */
function crease(at: number, turn: number, bend: number, stack: number) {
  const around = Math.abs(turn - Math.floor(turn) - 0.5) * 6
  const warp = noise(around + 3, at / 0.06) + 0.6 * noise(around * 2.1 + 9, at / 0.03 + 5)
  const slant = 0.11 * sine(2 * Math.PI * turn) + 0.045 * warp
  const fold = (length: number, seed: number) => {
    const wave = 0.5 + 0.5 * sine((2 * Math.PI * (at + slant)) / length + seed)
    return wave * wave * smooth(2.2 * noise(around * 1.3 + seed, (at + slant) / length + seed) - 0.55)
  }
  const pull = Math.min(1, 0.9 * near(bend / 0.08) + near((stack - 0.07) / 0.07) + 0.16)
  return Math.min(1, fold(0.062, 1.3) + 0.6 * fold(0.037, 4.1)) * pull * smooth((stack - 0.045) / 0.03)
}

/** Where a sleeve joins the trunk, in metres from the shoulder joint along the arm. */
const armscye = -0.026

/** Height of a boot's shaft above the ankle joint. A negative `drop` on its first station raises it. */
export const bootRise = ({ along: [top] }: Panel3D) => 0.075 - (top!.drop ?? 0)

/** Resolve a panel into a function from its square to the body, in the same frame as {@link clothWeights3D}. */
export function drapePanel3D(body: BodyMesh, figure: Mannequin3D, panel: Panel3D) {
  const joint = landmarks3D(body)
  const [part, handed] = panel.on.split('-')
  const side = handed === 'right' ? -1 : 1
  const tube = part === 'arm' ? figure.arm(side) : figure.leg(side)
  const socket = 0.079
  const elbow = length3D(subtract3D(joint('upperarm_l'), joint('lowerarm_l')))
  const knee = joint('calf_l').y
  const level = (at: string | number) => {
    if (typeof at === 'string') return at === 'crotch' ? figure.crotch - 0.004 : joint(at).y
    if (part === 'arm') return at * (tube.end - tube.start)
    return figure.crotch - 0.004 + at * (figure.ankle - figure.crotch)
  }
  const stations: Station[] = panel.along.map(({ at, ease, drop = 0, turn = panel.around }) => ({
    level: level(at) - (part === 'arm' ? -drop : drop),
    ease,
    turn,
  }))
  const [first, last] = [stations[0]!.level, stations.at(-1)!.level]
  // The crotch fork joins each leg to the hips and to the other leg.
  const fork = part === 'leg' && panel.along[0]!.at === 0
  const outer = Math.abs(panel.around[1] - panel.around[0]) > 0.5
  /** Ease and turns between the two nearest stations. */
  function station(at: number) {
    let i = 1
    while (i < stations.length - 1 && (stations[i]!.level - at) * (last - first) < 0) i++
    const low = stations[i - 1]!,
      high = stations[i]!
    const share = clamp((at - low.level) / (high.level - low.level))
    const ease = low.ease + (high.ease - low.ease) * share
    const from = low.turn[0] + (high.turn[0] - low.turn[0]) * share,
      to = low.turn[1] + (high.turn[1] - low.turn[1]) * share
    return { ease, from, to }
  }
  if (part === 'sling') {
    const strap = sling3D(figure, {
      side,
      low: first,
      reach: 0.118,
      width: panel.width ?? 0.044,
      ease: (height) => station(height).ease,
    })
    const [from, to] = panel.around
    return (u: number, v: number): Sample => {
      const point = strap(u, from + (to - from) * v)
      return { point, place: { region: 'torso', side: 0 }, ease: station(point.y).ease, crease: 0 }
    }
  }
  if (part === 'foot') {
    const { ease } = panel.along[0]!
    const boot = last3D(body, figure, side, ease, bootRise(panel))
    return (u: number, v: number): Sample => {
      const point = boot.place(v, panel.around[0] + (panel.around[1] - panel.around[0]) * u)
      return { point, place: { region: 'foot', side, along: boot.local(point).a }, ease, crease: 0 }
    }
  }
  return (u: number, v: number): Sample => {
    const at = first + (last - first) * v
    const { ease, from, to } = station(at)
    const turn = from + (to - from) * u
    if (part === 'torso')
      return {
        point: armhole(figure.torso(at, turn, ease), ease),
        place: { region: 'torso', side: 0 },
        ease,
        crease: 0,
      }
    if (part === 'arm') {
      const along = at - socket
      const fold = crease(at, turn, along - elbow, last - at) * smooth((along - 0.05) / 0.06)
      return {
        // Dive under the trunk before the armhole, so the two meet in one clean line.
        point: tube.place(at, turn, ease + 0.007 * fold - 0.045 * (1 - smooth((along - armscye + 0.022) / 0.024))),
        place: { region: 'arm', side, along },
        ease,
        crease: fold,
      }
    }
    const fold = crease(at, turn, at - knee - 0.02, at - last) * smooth((first - at - 0.1) / 0.1)
    const point = tube.place(Math.min(at, tube.end), turn, ease + 0.009 * fold)
    const place: Place3D = { region: 'leg', side }
    if (fork) {
      const blend = 1 - smooth((first - at) / (outer ? 0.13 : 0.06))
      const hips = outer ? figure.torso(first, side * 0.5 * u, ease) : inseam(u, ease)
      const drop = { ...hips, y: hips.y - (first - at) }
      return { point: mix3D(point, drop, blend), place, ease, crease: fold }
    }
    return { point, place, ease, crease: fold }
  }
  /** Tuck cloth of the trunk into the sleeve wherever the two run side by side past the armhole. */
  function armhole(point: Vector3D, ease: number) {
    const sleeve = figure.arm(point.x < figure.axis.x ? -1 : 1)
    const { at, turn, center, distance } = sleeve.near(point)
    const along = at - socket
    const beyond = distance - sleeve.radius(at, turn) - ease + 0.012
    if (along < armscye + 0.016 || beyond <= 0) return point
    // The shoulder blade stays flat, because it is well inside the shoulder joint.
    const wide = Math.abs(point.x - figure.axis.x) - 0.6 * (joint('upperarm_l').x - figure.axis.x)
    const share =
      smooth(wide / 0.045) *
      smooth((along - armscye - 0.016) / 0.02) *
      (1 - smooth(beyond / 0.1)) *
      (1 - smooth((along - 0.1) / 0.05))
    return mix3D(point, center, (beyond * share) / distance)
  }
  function inseam(u: number, ease: number) {
    const back = figure.torso(first, 0.5, ease),
      front = figure.torso(first, 0, ease)
    const point = mix3D(back, front, u)
    return add3D(point, { x: 0, y: -0.012 * sine(Math.PI * u), z: 0 })
  }
}

export function tailorGarment3D(body: BodyMesh, garment: Garment3D, depth = 0): ReturnType<typeof fitGarment3D> {
  const grid = garmentPanels3D(garment.panels)
  const figure = mannequin3D(body, garment.hang)
  const weigh = clothWeights3D(body, depth)
  const positions: number[] = [],
    normals: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    ease: number[] = []
  for (const panel of garment.panels) {
    const sample = drapePanel3D(body, figure, panel)
    for (let row = 0; row < panel.nv; row++)
      for (let column = 0; column < panel.nu; column++) {
        const { point, place, ease: gap } = sample(column / (panel.nu - 1), row / (panel.nv - 1))
        positions.push(point.x, point.y, point.z)
        normals.push(0, 1, 0)
        ease.push(gap)
        for (const { joint, weight } of weigh(point, place)) {
          joints.push(joint)
          weights.push(weight)
        }
      }
  }
  return {
    ...grid,
    thickness: garment.thickness,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    joints,
    weights,
    ease,
  }
}
