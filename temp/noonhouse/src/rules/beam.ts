import { type Vector3D, add3D, cosine, scale3D, sine } from '@automataframework/core'
import { worldQuery3D } from '@automataframework/physics'
import { at, beamHeight, doors, flowers, rail, slit } from './plan.ts'
import { type Play, type Ray, type Thing, flatDistance } from './state.ts'

/** The most legs one beam can have. Two mirrors that face each other would go on for ever. */
const most = 14
const reach = 40
const width = 0.14

/** Steps of 45 degrees, from east through south. */
export const headingOf = (steps: number): Vector3D => {
  const angle = (steps * Math.PI) / 4
  return at(cosine(angle), 0, sine(angle))
}

/** Where a mirror sends a beam. Whole steps keep it exact. An edge-on mirror lets the beam pass. */
export const bounce = (heading: number, turn: number) => (((turn - heading + 4) % 8) + 8) % 8

/** Splits to the left and the right. */
const split = (heading: number) => [(heading + 6) % 8, (heading + 2) % 8]

type Optic = Pick<Thing, 'id' | 'kind' | 'turn'> & { position3D: Vector3D }

function optics({ game }: Play): Optic[] {
  const { things, held, cart } = game
  return [
    ...things.filter(({ id, kind }) => id !== held && kind !== 'stone'),
    {
      id: 'cart',
      kind: 'mirror',
      turn: rail.turn,
      position3D: at(cart.x, 0, rail.z),
    },
  ]
}

/** Follows the sun through every mirror and prism, and leaves the legs in `game.rays`. */
export function shine(simulation: Play) {
  const { game } = simulation
  const query = worldQuery3D(simulation)
  const all = optics(simulation)
  const rays: Ray[] = []
  const waiting: { from3D: Vector3D; heading: number; skip: string }[] = [{ from3D: slit, heading: 0, skip: '' }]
  while (waiting.length && rays.length < most) {
    const { from3D, heading, skip } = waiting.shift()!
    const ahead = headingOf(heading)
    const start = add3D(from3D, scale3D(ahead, 0.02))
    const wall = query.sight(start, add3D(start, scale3D(ahead, reach)), {
      mask: ['world'],
      skip: ['player'],
    })
    let far = wall ? wall.distance + 0.02 : reach
    let met: Optic | undefined
    for (const optic of all) {
      if (optic.id === skip) continue
      const x = optic.position3D.x - from3D.x
      const z = optic.position3D.z - from3D.z
      const along = x * ahead.x + z * ahead.z
      if (along <= 0.05 || along >= far || Math.abs(x * ahead.z - z * ahead.x) > width) continue
      far = along
      met = optic
    }
    const to3D = met ? { ...met.position3D, y: beamHeight } : { ...add3D(from3D, scale3D(ahead, far)), y: beamHeight }
    rays.push({ from3D, to3D, heading })
    if (!met) continue
    const next = met.kind === 'prism' ? split(heading) : [bounce(heading, met.turn)]
    for (const way of next) waiting.push({ from3D: to3D, heading: way, skip: met.id })
  }
  game.rays = rays
}

/** Says whether a beam runs squarely into a place. */
function strikes({ from3D, to3D, heading }: Ray, place: Vector3D, wanted: number) {
  if (heading !== wanted) return false
  const ahead = headingOf(heading)
  const x = place.x - from3D.x
  const z = place.z - from3D.z
  const long = flatDistance(from3D, to3D)
  const along = x * ahead.x + z * ahead.z
  return along > 0 && along < long + 0.35 && Math.abs(x * ahead.z - z * ahead.x) < 0.2
}

/** Counts how long each door and flower has had light. */
export function warm(simulation: Play) {
  const { game } = simulation
  const lit = (place: Vector3D, heading: number) => game.rays.some((ray) => strikes(ray, place, heading))
  for (const [index, { x, z, heading }] of doors.entries()) {
    const door = game.doors[index]!
    door.lit = lit(at(x, beamHeight, z), heading) ? door.lit + 1 : Math.max(0, door.lit - 2)
  }
  for (const [index, { position3D, heading }] of flowers.entries()) {
    const flower = game.flowers[index]!
    flower.lit = lit(position3D, heading) ? Math.min(90, flower.lit + 1) : Math.max(0, flower.lit - 3)
  }
}
