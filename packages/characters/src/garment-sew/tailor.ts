import { bootRise } from '../garment-drape/layers.ts'
import { ring } from '../garment-support/skirt.ts'
import { add3D, clamp, sine, subtract3D, length3D, type Vector3D } from '@automataframework/core'
import { landmarks3D, type fitGarment } from '../garment-cut/garment-fit.ts'
import { garmentPanels3D } from '../garment-cut/panels.ts'
import type { Garment3D, Panel3D } from '../recipe-outfit/outfit.ts'
import { crease, type Crease3D } from '../garment-detail/crease.ts'
import { mix3D, smooth } from '../cloth/tube.ts'
import { sling3D } from './sling.ts'
import type { Place3D } from '../garment-drape/bind.ts'
import type { Facet3D } from './cast.ts'
import type { Fitting3D } from '../garment-drape/fitting.ts'

type Station = { level: number; ease: number; turn: readonly [number, number] }
type Sample = { point: Vector3D; place: Place3D; ease: number }
type Drape = { sample: (u: number, v: number) => Sample; crease?: Crease3D }

/** Where a sleeve joins the trunk, in metres from the shoulder joint along the arm. */
const armscye = -0.026

/** Resolve a panel into a function from its square to the body, in the same frame as its joint weights. A strap clears the cloth `beneath` it. */
function drapePanel3D(
  fitting: Fitting3D,
  panel: Panel3D,
  hang: number | undefined,
  lastFor: ReturnType<Fitting3D['lasts']>,
  beneath: readonly Facet3D[],
): Drape {
  const joint = landmarks3D(fitting.body)
  const figure = fitting.figure(hang)
  const [part = 'leg', handed] = panel.on.split('-')
  const side = handed === 'right' ? -1 : 1
  const tube = part === 'arm' ? figure.arm(side) : figure.leg(side)
  const socket = 0.079
  const elbow = length3D(subtract3D(joint('upperarm_l'), joint('lowerarm_l')))
  const knee = joint('calf_l').y
  const level = (at: string | number) => {
    if (typeof at === 'string') return at === 'crotch' ? figure.crotch - 0.004 : joint(at).y
    if (part === 'skirt') return joint('pelvis').y + at * (figure.ankle - joint('pelvis').y)
    if (part === 'hat') return at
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
    const span = high.level - low.level
    const share = span ? clamp((at - low.level) / span) : 0
    const ease = low.ease + (high.ease - low.ease) * share
    const from = low.turn[0] + (high.turn[0] - low.turn[0]) * share,
      to = low.turn[1] + (high.turn[1] - low.turn[1]) * share
    return { ease, from, to }
  }
  function sling(): Drape {
    const width = panel.width ?? 0.044
    const strap = sling3D(figure, { side, low: first, reach: 0.112, width, ease: (y) => station(y).ease, beneath })
    const [from, to] = panel.around
    const place = (u: number, v: number): Sample => {
      const point = strap(u, from + (to - from) * v)
      return { point, place: { region: 'torso', side: 0 }, ease: station(point.y).ease }
    }
    return { sample: place }
  }
  function foot(): Drape {
    const { ease } = panel.along[0]!
    const boot = lastFor(hang, side, ease, bootRise(panel), panel.along.at(-1)!.ease)
    const place = (u: number, v: number): Sample => {
      const point = boot.place(v, panel.around[0] + (panel.around[1] - panel.around[0]) * u)
      return { point, place: { region: 'foot', side, along: boot.local(point).a }, ease }
    }
    return { sample: place }
  }
  function spot(u: number, v: number) {
    const at = first + (last - first) * v
    const { ease, from, to } = station(at)
    return { at, ease, turn: from + (to - from) * u }
  }
  function round(head: boolean): Drape {
    const support = head ? figure.supports.find(({ joints }) => joints[0] === 'head')! : fitting.skirt()
    const pivot = joint(head ? 'head' : 'pelvis')
    const top = head ? support.points.reduce((most, point) => Math.max(most, point.y), pivot.y) : pivot.y
    return {
      sample(u, v) {
        const { at, ease, turn } = spot(u, v)
        const center = { ...pivot, y: head ? pivot.y + (top - pivot.y) * at : at }
        // Flare below the hip so the chord between the legs clears a bent knee.
        const flare = head ? 0 : 0.012 + 0.045 * smooth((pivot.y - at) / 0.45)
        const point = ring(support, center, turn, ease + flare)
        if (head && at === 1) return { point: { ...center, y: top + ease }, place: { region: 'head', side: 0 }, ease }
        return { point, place: { region: head ? 'head' : 'skirt', side: 0 }, ease }
      },
    }
  }
  function fold(at: number, turn: number) {
    if (part === 'arm') return crease(at, turn, at - socket - elbow, last - at) * smooth((at - socket - 0.05) / 0.06)
    return crease(at, turn, at - knee - 0.02, at - last) * smooth((first - at - 0.1) / 0.1)
  }
  function torso(u: number, v: number): Sample {
    const { at, ease, turn } = spot(u, v)
    const waist = stations.every((entry) => entry.level <= joint('spine_04').y && entry.level >= joint('pelvis').y)
    return {
      point: armhole(figure.torso(at, turn, ease), ease),
      place: { region: part === 'band' || waist ? 'band' : 'torso', side: 0 },
      ease,
    }
  }
  function arm(u: number, v: number): Sample {
    const { at, ease, turn } = spot(u, v)
    const along = at - socket
    return {
      // Dive under the trunk before the armhole, so the two meet in one clean line.
      point: tube.place(
        at,
        turn,
        ease + 0.007 * fold(at, turn) - 0.045 * (1 - smooth((along - armscye + 0.022) / 0.024)),
      ),
      place: { region: 'arm', side, along },
      ease,
    }
  }
  function leg(u: number, v: number): Sample {
    const { at, ease, turn } = spot(u, v)
    // Compress folds as the available space tapers inside a shaft.
    const relief = clamp(ease - 0.004, 0, 0.009)
    const point = tube.place(Math.min(at, tube.end), turn, ease + relief * fold(at, turn))
    const place: Place3D = { region: 'leg', side }
    if (fork) {
      const blend = 1 - smooth((first - at) / (outer ? 0.13 : 0.06))
      const hips = outer ? figure.torso(first, side * 0.5 * u, ease) : inseam(u, ease)
      const drop = { ...hips, y: hips.y - (first - at) }
      return { point: mix3D(point, drop, blend), place, ease }
    }
    return { point, place, ease }
  }
  function folds(u: number, v: number) {
    const { at, turn } = spot(u, v)
    return fold(at, turn)
  }
  const trunk = () => ({ sample: torso })
  const drape: Record<string, () => Drape> = {
    arm: () => ({ sample: arm, crease: folds }),
    leg: () => ({ sample: leg, crease: folds }),
    skirt: () => round(false),
    hat: () => round(true),
    sling,
    foot,
    torso: trunk,
    band: trunk,
  }
  return (drape[part] ?? drape.leg!)()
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

export function tailorGarment3D(
  fitting: Fitting3D,
  garment: Garment3D,
  depth: number,
  lastFor: ReturnType<Fitting3D['lasts']>,
  beneath: readonly Facet3D[],
): ReturnType<typeof fitGarment> & { creases: (Crease3D | undefined)[] } {
  const grid = garmentPanels3D(garment.panels)
  const weigh = fitting.weigh()
  const creases: (Crease3D | undefined)[] = []
  const positions: number[] = [],
    normals: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    ease: number[] = []
  for (const panel of garment.panels) {
    const { sample, crease: folds } = drapePanel3D(fitting, panel, garment.hang, lastFor, beneath)
    creases.push(folds)
    for (let row = 0; row < panel.nv; row++)
      for (let column = 0; column < panel.nu; column++) {
        const { point, place, ease: gap } = sample(column / (panel.nu - 1), row / (panel.nv - 1))
        positions.push(point.x, point.y, point.z)
        normals.push(0, 1, 0)
        ease.push(gap)
        for (const { joint, weight } of weigh(point, place, depth)) {
          joints.push(joint)
          weights.push(weight)
        }
      }
  }
  return {
    ...grid,
    creases,
    thickness: garment.thickness,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    joints,
    weights,
    ease,
  }
}
