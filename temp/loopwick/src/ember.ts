import {
  type Simulation,
  type Vector2D,
  Events,
  clamp,
  cosine,
  angleOf,
  distance2D,
  gameTick,
  length2D,
  normalize2D,
  position2D,
  sine,
  stick,
  takePress,
  ticksFromSeconds,
} from '@automataframework/core'
import { closeLoop, spacing, trimThread } from './thread.ts'
import { finishLoop } from './loops.ts'
import { ember, glade, night } from './things.ts'

const speed = 2.35
const turn = 0.105
const dash = { times: 2.2, ticks: 14, rest: ticksFromSeconds(1) }
/** Mouse and finger travel arrive in small steps, so this many of them turn the aim right round. */
const swingWeight = 6

function aimOf(simulation: Simulation, player: number, aim: Vector2D): Vector2D {
  const [x, y] = stick(simulation, 'move', player)
  if (length2D({ x, y }) > 0.2) return normalize2D({ x, y })
  const [across, down] = stick(simulation, 'swing', player)
  if (!across && !down) return aim
  return normalize2D({ x: aim.x + across * swingWeight, y: aim.y + down * swingWeight })
}

function turnToward(heading: number, aim: Vector2D) {
  const difference = angleOf(aim.y, aim.x) - heading
  return heading + clamp(angleOf(sine(difference), cosine(difference)), -turn, turn)
}

/** The ember always flies. The player only bends its path, and the thread closes when it crosses itself. */
export function flyEmbers(simulation: Simulation) {
  if (simulation.shared(night).get().ending) return
  const now = gameTick(simulation)
  for (const entity of simulation.query(ember, position2D)) {
    const own = entity.get(ember)!
    const at = entity.get(position2D)!
    const aim = aimOf(simulation, own.player, own.aim)
    let { dashUntil, dashReady } = own
    if (now >= dashReady && takePress(simulation, 'dash', own.player)) {
      dashUntil = now + dash.ticks
      dashReady = now + dash.rest
      simulation.trigger(Events.dash, { position2D: at, player: own.player })
    }
    const pace = now < own.hurtUntil ? 0.5 : now < dashUntil ? dash.times : 1
    let heading = turnToward(own.heading, aim)
    let next = { x: at.x + cosine(heading) * speed * pace, y: at.y + sine(heading) * speed * pace }
    const out = { x: next.x - glade.middle.x, y: next.y - glade.middle.y }
    if (length2D(out) > glade.radius) {
      // Slide along the trees, the way the ember was already going.
      const edge = normalize2D(out)
      const side = cosine(heading) * -edge.y + sine(heading) * edge.x < 0 ? -1 : 1
      next = { x: glade.middle.x + edge.x * glade.radius, y: glade.middle.y + edge.y * glade.radius }
      heading = angleOf(edge.x * side - edge.y * 0.2, -edge.y * side - edge.x * 0.2)
    }
    entity.set(position2D, next)
    const last = own.thread.at(-1)
    let { thread } = own
    let made: ReturnType<typeof closeLoop>
    if (now >= own.hurtUntil && (!last || distance2D(last, next) >= spacing)) {
      made = closeLoop(thread, next)
      thread = trimThread([...(made?.tail ?? thread), next], own.length)
    }
    entity.set(ember, { ...own, aim, heading, dashUntil, dashReady, thread })
    if (made) finishLoop(simulation, entity, made.loop)
  }
}
