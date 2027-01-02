// The job itself: take the coupe back, lose Sal's man, and park it in Nettie's garage.
import {
  clamp,
  feedback,
  gameTick,
  hint,
  lose,
  marker,
  playSound,
  signpost,
  stopMusic,
  ticksFromSeconds,
  win,
} from '@automataframework/core'
import type { Block } from './ground.ts'
import { nearestCar } from './hero.ts'
import { sees } from './street.ts'
import {
  type Play,
  type Stage,
  at,
  beforeGarage,
  carOf,
  flatDistance,
  garage,
  personOf,
  whereabouts,
} from './things.ts'

const say = (simulation: Play, speaker: string, words: string, seconds: number, wait = 0) =>
  feedback(simulation, {
    type: 'line',
    speaker,
    words,
    at: gameTick(simulation) + ticksFromSeconds(wait),
    ticks: ticksFromSeconds(seconds),
  })

function enter(simulation: Play, stage: Stage) {
  const { game } = simulation
  game.stage = stage
  if (stage === 'escape') {
    game.tail = 1
    game.task = 'taskEscape'
  }
  if (stage === 'deliver') {
    game.task = game.hero.car === 'coupe' ? 'taskDeliver' : 'taskReturn'
    playSound(simulation, 'clear')
  }
  if (stage === 'done' || stage === 'lost') game.endedAt = gameTick(simulation)
}
function fail(simulation: Play, why: string) {
  simulation.game.why = why
  signpost(simulation, why, gameTick(simulation), ticksFromSeconds(1.9))
  stopMusic(simulation)
  playSound(simulation, 'lost')
  enter(simulation, 'lost')
}
export function runJob(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const now = gameTick(simulation)
    const { hero } = game
    if (game.stage === 'done' || game.stage === 'lost') {
      if (now - game.endedAt < ticksFromSeconds(game.stage === 'done' ? 2.6 : 1.9)) return
      if (game.stage === 'done') win(simulation)
      else lose(simulation)
      return
    }
    if (now === 1) say(simulation, 'nettie', 'lineStart', 6)
    game.seconds = Math.floor(now / 60)
    const coupe = carOf(game, 'coupe')
    game.hearts = Math.ceil(coupe.health * 4)
    const player = whereabouts(game)
    if (game.stage === 'steal') {
      if (hero.car === 'coupe') {
        enter(simulation, 'escape')
        say(simulation, 'brisk', 'lineBrisk', 3.5)
        // Nettie has gone ahead to open up.
        Object.assign(personOf(game, 'nettie'), { x: 30.3, z: -12.2, yaw: -1.57, y: 0.15 })
      }
      return
    }
    game.seen = sees(simulation, blocks)
    const brisk = personOf(game, 'brisk')
    const from = brisk.mood === 'drive' ? carOf(game, 'chaser') : brisk
    const gap = flatDistance(from, player)
    if (game.stage === 'escape') {
      // On your bumper he gains. In sight he keeps up. Round a corner he loses you.
      game.tail = clamp(game.tail + (game.seen && gap < 13 ? 0.009 : -1 / ticksFromSeconds(game.seen ? 16 : 7)))
      game.chasing += 1
      game.near = Math.ceil(game.tail * 5)
      feedback(simulation, { type: 'hud', name: 'chased', held: true })
      if (game.tail === 0) {
        enter(simulation, 'deliver')
        say(simulation, 'nettie', 'lineClear', 4)
      }
    } else {
      game.task = hero.car === 'coupe' ? 'taskDeliver' : 'taskReturn'
      if (game.seen && gap < 17) {
        enter(simulation, 'escape')
        say(simulation, 'brisk', 'lineAgain', 3)
      }
    }
    // Hemmed in and stopped, he only has to walk up to the door.
    const pinned = hero.car && brisk.mood === 'drive' && gap < 5.2 && Math.abs(player.vx) + Math.abs(player.vz) < 1.6
    game.boxed = clamp(game.boxed + (pinned ? 1 / ticksFromSeconds(2.2) : -0.03))
    if (coupe.health <= 0) return fail(simulation, 'whyWrecked')
    if (game.boxed >= 1) return fail(simulation, 'whyBoxed')
    if (!hero.car && brisk.mood === 'chase' && gap < 0.95) return fail(simulation, 'whyCaught')
    if (
      game.stage === 'deliver' &&
      flatDistance(coupe, garage) < 2.4 &&
      Math.abs(coupe.speed) < 1.2 &&
      hero.car === 'coupe'
    ) {
      game.pay = Math.round((200 + coupe.health * 500 + Math.max(0, 180 - game.seconds) * 2) / 10) * 10
      playSound(simulation, 'paid')
      say(simulation, 'nettie', 'lineDone', 3)
      enter(simulation, 'done')
    }
  }
}
/** One mark for where to go, and one word for what the button does. */
export function guide(simulation: Play) {
  const { game } = simulation
  if (game.stage === 'done' || game.stage === 'lost') return
  const coupe = carOf(game, 'coupe')
  const goal = (x: number, y: number, z: number) => marker(simulation, { kind: 'goal', position3D: at(x, y, z) })
  if (game.hero.car !== 'coupe') goal(coupe.x, 1.9, coupe.z)
  else if (game.stage === 'deliver') {
    const near = flatDistance(coupe, garage) < 9
    goal(near ? garage.x : beforeGarage.x, 2.6, garage.z)
  }
  const car = nearestCar(simulation)
  if (car)
    hint(simulation, {
      label: 'getIn',
      at: at(car.x, 1.35, car.z),
      thing: car.id === 'coupe' ? 'theCoupe' : 'theSedan',
    })
}
