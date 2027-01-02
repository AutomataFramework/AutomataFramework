import { placeOf2D, scene2D } from '@automataframework/2d'
import {
  type Simulation,
  chance,
  cosine,
  gameTick,
  lerp,
  lose,
  position2D,
  playMusic,
  random,
  randomInteger,
  sine,
  ticksFromSeconds,
  win,
} from '@automataframework/core'
import {
  type Kind,
  Moments,
  closing,
  closingTicks,
  ember,
  endingTicks,
  glade,
  night,
  nightTicks,
  rising,
  risingTicks,
  shade,
} from './things.ts'

/** The first three shades wait beside the ember, so the first loop is seconds away. */
const firstShades = ['shade', 'shade-2', 'shade-3'] as const

export function startNight(simulation: Simulation) {
  const scene = simulation.content(scene2D, 'glade')
  const place = placeOf2D(scene, 'ember')
  for (const { id } of simulation.state.players) {
    const at = { x: place.x, y: place.y - id * 24 }
    simulation.spawn(
      ember({
        player: id,
        heading: 0,
        aim: { x: 1, y: 0 },
        thread: [],
        length: 300,
        hurtUntil: 0,
        dashUntil: 0,
        dashReady: 0,
      }),
      position2D(at),
    )
  }
  for (const [index, id] of firstShades.entries())
    simulation.spawn(shade({ kind: 'drifter', speed: 0.13, phase: index * 2 }), position2D(placeOf2D(scene, id)))
  const store = simulation.shared(night)
  store.setKey('left', nightTicks)
  store.setKey('nextWave', ticksFromSeconds(5))
  store.setKey('nextFirefly', ticksFromSeconds(12))
}

function spawnWave(simulation: Simulation, share: number) {
  const angle = random(simulation) * Math.PI * 2
  const count = randomInteger(simulation.state, 2, 3 + Math.floor(share * 3))
  const snipper = share > 0.3 && chance(simulation, 0.45)
  for (let index = 0; index < count; index += 1) {
    const kind: Kind = snipper && index === 0 ? 'snipper' : 'drifter'
    const aside = angle + (random(simulation) - 0.5) * 0.3
    const reach = glade.radius + 8 + random(simulation) * 26
    const speed = lerp(0.27, 0.42, share) * (kind === 'snipper' ? 1.45 : 0.9 + random(simulation) * 0.2)
    simulation.spawn(
      shade({ kind, speed, phase: random(simulation) * 6 }),
      position2D({ x: glade.middle.x + cosine(aside) * reach, y: glade.middle.y + sine(aside) * reach }),
    )
  }
}

/** Sends the waves, closer together as dawn nears, and a firefly now and then. */
export function sendShades(simulation: Simulation) {
  const store = simulation.shared(night)
  const { left, nextWave, nextFirefly, ending } = store.get()
  if (ending) return
  const now = gameTick(simulation)
  const share = 1 - left / nightTicks
  if (now >= nextWave) {
    spawnWave(simulation, share)
    store.setKey('nextWave', now + ticksFromSeconds(lerp(4.6, 2.4, share)))
  }
  if (now >= nextFirefly) {
    const angle = random(simulation) * Math.PI * 2
    simulation.spawn(
      shade({ kind: 'firefly', speed: 0.9, phase: 0, leavesAt: now + ticksFromSeconds(12) }),
      position2D({ x: glade.middle.x + cosine(angle) * 112, y: glade.middle.y + sine(angle) * 112 }),
    )
    store.setKey('nextFirefly', now + ticksFromSeconds(16))
  }
}

/** Counts down to dawn, and lets dawn or darkness play out before the end screen. */
export function passNight(simulation: Simulation) {
  playMusic(simulation, 'music')
  const store = simulation.shared(night)
  const { left, light, ending, endsAt } = store.get()
  const now = gameTick(simulation)
  if (ending) {
    if (now >= endsAt) (ending === 'dawn' ? win : lose)(simulation)
    return
  }
  store.setKey('left', Math.max(0, left - 1))
  if (light > 0 && left > 1) return
  const next = light > 0 ? 'dawn' : 'dark'
  store.setKey('ending', next)
  store.setKey('endsAt', now + endingTicks)
  simulation.trigger(Moments[next], { position2D: glade.middle })
}

/** Takes away closed loops and points once they have been shown. */
export function clearShown(simulation: Simulation) {
  const now = gameTick(simulation)
  for (const entity of simulation.query(closing)) if (now - entity.get(closing)!.born >= closingTicks) entity.destroy()
  for (const entity of simulation.query(rising)) if (now - entity.get(rising)!.born >= risingTicks) entity.destroy()
}
