import { seededRandom, type PlayerInput } from '@automataframework/core'
import type { PersonaName } from '../timeline.ts'
import { candidates, type ActionSet } from './actions.ts'
import type { Lookahead } from './lookahead.ts'

export type Player = Extract<PersonaName, 'timid' | 'greedy' | 'novice'>
type Score = (input: PlayerInput, ticks: number) => Lookahead
const interval = 10

function choose(name: Player, actions: ActionSet, score: Score, random: () => number) {
  const timid = name === 'timid'
  const forecasts = new Map<PlayerInput, Lookahead>()
  return candidates(actions, (choices) => {
    const ranked = choices.map((input) => {
      const future = forecasts.get(input) ?? score(input, 20)
      forecasts.set(input, future)
      const { progress, reward, vitality, incidents, fatal, atRisk } = future
      const utility = timid ? 4 * vitality - 6 * incidents + 0.5 * progress : reward + 2 * progress - 6 * fatal
      return { input, utility, atRisk }
    })
    const safe = ranked.filter((item) => !item.atRisk)
    const allowed = timid && safe.length ? safe : ranked
    const highest = Math.max(...allowed.map((item) => item.utility))
    const ties = allowed.filter((item) => item.utility === highest)
    return ties[Math.floor(random() * ties.length)]!.input
  })
}

export function persona(name: Player, seed: number, actions: ActionSet) {
  const stream = [...name].reduce((value, letter) => Math.imul(value, 31) + letter.charCodeAt(0), seed)
  const random = seededRandom(stream)
  const novice = name === 'novice'
  let held: PlayerInput = { down: [], sticks: {} }
  let delay = 0
  return (elapsed: number, vision: (lag: number) => Score): PlayerInput => {
    if (elapsed % interval === 0) {
      const lag = novice ? 18 + Math.floor(random() * 6) : 0
      const next = choose(name, actions, vision(lag), random)
      const sticks = novice && random() < 0.25 ? held.sticks : next.sticks
      const press = next.down[0]
      const newPress = press && !held.down.includes(press)
      delay = novice && newPress ? (random() < 0.08 ? interval : Math.floor(random() * 7)) : 0
      held = { sticks, down: delay === interval ? [] : next.down }
    }
    return elapsed % interval < delay ? { sticks: held.sticks, down: [] } : held
  }
}
