// The course of the evening: it opens, the clock runs, clues are kept, and it ends one way or the other.
import { cameraRig2D, useCamera2D } from '@automataframework/2d'
import {
  type Vector2D,
  checkpoint,
  clamp,
  flagOf,
  itemCountOf,
  lose,
  marker,
  playBackground,
  playMusic,
  playSound,
  position2D,
  win,
} from '@automataframework/core'
import { goalStatus } from '@automataframework/extensions/goals'
import { foundCount } from '@automataframework/extensions/journal'
import { type PlacesFile, updateLevels } from '@automataframework/extensions/levels'
import { updateMap } from '@automataframework/extensions/maps'
import { deskOf } from './desk.ts'
import { inScene, talking } from './people.ts'
import { type CaseFile, type Play, Moments, detective, eye, newDetective } from './things.ts'
import { area, cell, spot, world } from './town.ts'

/** Half a day of the routines, nine minutes of play, from six o'clock to midnight. */
export const midnight = 32_400
/** A detective who missed the ferry gets at least this long at the next try. */
export const grace = 7200

export function openCase(simulation: Play) {
  for (const { id } of simulation.state.players) {
    const { x, y } = spot('start')
    simulation.spawn(detective(newDetective(id)), position2D({ x: x + id * 18, y }))
  }
  simulation.spawn(eye, position2D(lookingAt(simulation, spot('start'))))
}

export function runEvening(simulation: Play) {
  const { game } = simulation
  const desk = deskOf(simulation)
  if (!game.begun) {
    game.begun = true
    desk.sequencer.start(simulation, game.sequences, 'arrival')
  }
  for (const { id } of simulation.state.players)
    desk.talker.update(simulation, simulation.state, game.talks, game.rules, { player: id })
  if (inScene(simulation) || talking(simulation) || game.lostAt) return
  if (game.opening && --game.opening === 0)
    desk.rules.run(simulation, game.rules, [{ type: 'custom', name: 'shop.open', params: { id: 'cart' } }], {
      player: 0,
      tick: simulation.state.tick,
      trigger: 'cart',
    })
  game.time += 1
  const minutes = Math.min(360, Math.floor((game.time / midnight) * 72) * 5)
  const hour = (18 + Math.floor(minutes / 60)) % 24
  game.clock = `${String(hour).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** Changes areas behind the fade. */
export function arrive(simulation: Play) {
  const { game } = simulation
  const change = updateLevels(simulation, simulation.state, game.levels)
  if (!change) return
  const { doors } = simulation.content<PlacesFile>('places', change.to)
  const door = doors.find(({ id }) => id === change.arrive)
  if (!door) return
  // Come out a step away from the gate, so nobody walks straight back through it.
  const { x, y } = door.position2D
  const inward = door.to === change.to ? 0 : x < world.width / 2 ? -24 : 24
  for (const entity of simulation.query(detective, position2D))
    entity.set(position2D, { x: x + inward + entity.get(detective)!.player * 16, y })
  for (const entity of simulation.query(eye)) entity.set(position2D, lookingAt(simulation, { x: x + inward, y }))
}

/** Counts for the HUD, a save after each clue, and the marks on the map. */
export function keepNotes(simulation: Play) {
  const { game } = simulation
  const { clues, town, goals } = deskOf(simulation)
  const coins = itemCountOf(game.rules, 'coins')
  if (coins !== game.coins && game.begun) simulation.trigger(Moments.coin, {})
  game.coins = coins
  const { found } = foundCount(clues, game.rules)
  if (found > game.clues) {
    simulation.trigger(Moments.clue, {})
    game.quietUntil = simulation.state.tick + 150
    checkpoint(simulation)
  }
  game.clues = found
  const [one] = simulation.query(detective, position2D)
  const at = one?.get(position2D)
  if (!at) return
  updateMap(simulation, town, game.rules, at)
  marker(simulation, { kind: 'player', position2D: at })
  const goal = whereTo(game, (id) => goalStatus(goals, game.rules, id) === 'open')
  if (goal) marker(simulation, { kind: 'goal', position2D: { x: goal.x, y: goal.y - 32 } })
}

/** The mark for the first open goal. Where the chime is stays a secret until somebody mentions the boathouse. */
function whereTo({ people, rules }: CaseFile, open: (id: string) => boolean): Vector2D | undefined {
  if (open('witness')) return people['odette']!.position2D
  if (open('tower')) return spot('tower')
  if (open('accuse')) return people['mayor']!.position2D
  const told = ['bram-boots', 'marla-ladder', 'boathouse'].some((card) => flagOf(rules, `talk.town.${card}.seen`))
  return open('chime') && told ? { x: 920, y: 168 } : undefined
}

const endingTicks = 130
export function endCase(simulation: Play) {
  const { game, state } = simulation
  if (flagOf(game.rules, 'sequence.unmasked.done')) return win(simulation)
  const wrong = flagOf(game.rules, 'case.wrong') && !talking(simulation)
  if (!game.lostAt && (wrong || game.time >= midnight)) {
    game.lostAt = state.tick
    simulation.trigger(Moments.wrong, {})
  }
  if (game.lostAt && (wrong || state.tick >= game.lostAt + endingTicks)) lose(simulation)
}

/** Everybody has a voice of a few notes. It plays on the voice bus, which turns the music down while it speaks. */
const voices: Readonly<Record<string, string>> = {
  odette: 'voice-high',
  wren: 'voice-high',
  marla: 'voice-soft',
  mayor: 'voice-soft',
}
export function playSounds(simulation: Play) {
  const { game, state } = simulation
  const docks = game.levels.now === 'docks'
  playMusic(simulation, docks ? 'music-docks' : 'music-market')
  playBackground(simulation, docks ? 'waves' : 'evening')
  const { babble } = game
  const [talk] = Object.values(game.talks.open)
  const line = talk ? `${talk.card}/${talk.line}` : ''
  if (line !== babble.line) {
    babble.line = line
    babble.left = talk?.speaker ? 14 : 0
    babble.voice = voices[talk?.speaker ?? ''] ?? 'voice-low'
  }
  if (babble.left && state.tick % 5 === 0) {
    babble.left -= 1
    playSound(simulation, babble.voice)
  }
}

const view = { x: 124, y: 122 }
/** The camera stays in one area at a time, and shows a little of what is past its edge on a wide screen. */
function lookingAt({ game }: Play, at: Vector2D): Vector2D {
  const left = game.levels.now === 'docks' ? world.width / 2 : 0
  return {
    x: clamp(at.x, left + view.x, left + area.columns * cell - view.x),
    y: clamp(at.y - 6, view.y, world.height - view.y),
  }
}

export function moveEye(simulation: Play) {
  const [one] = simulation.query(detective, position2D)
  const at = one?.get(position2D)
  for (const entity of simulation.query(eye, position2D)) {
    if (at) {
      const now = entity.get(position2D)!
      const goal = lookingAt(simulation, at)
      entity.set(position2D, { x: now.x + (goal.x - now.x) * 0.14, y: now.y + (goal.y - now.y) * 0.14 })
    }
  }
}
export const aim = (simulation: Play) => void cameraRig2D(simulation, 'camera')
export function followEye(simulation: Play) {
  const [target] = simulation.query(eye)
  if (target !== undefined) useCamera2D(simulation, { target })
  aim(simulation)
}
