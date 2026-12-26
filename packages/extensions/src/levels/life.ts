import { gameTick } from '@automataframework/core'
import {
  Events,
  type Simulation,
  hudEvent,
  death,
  hitFlash,
  rumble,
  shake,
  type Vector2D,
  type RuleEvent,
  type RuleManager,
  type Ticking,
  ticksFromSeconds,
  ticksPerSecond,
  trait,
} from '@automataframework/core'
import { actions } from './life-actions.ts'

export type Health = { now: number; most: number; safeUntil: number; healAt: number }
export const health = trait('health', { now: 0, most: 0, safeUntil: 0, healAt: 0 })
export type Respawn = { level: string; position2D: Vector2D }
export type Life = { health: Health; deaths: number; deadUntil: number; respawn: Respawn }
export type LifeSettings = {
  safeTicks: number
  healAfterTicks: number
  healEveryTicks: number
  healBy: number
  deathTicks: number
}
export const lifeSettings: LifeSettings = {
  safeTicks: ticksPerSecond,
  healAfterTicks: ticksFromSeconds(3),
  healEveryTicks: ticksPerSecond,
  healBy: 1,
  deathTicks: ticksFromSeconds(2.5),
}

function positive(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 1) throw new RangeError('Use a whole amount of 1 or more.')
  return amount
}

export function createLife(most: number, respawn: Respawn): Life {
  return {
    health: { now: positive(most), most, safeUntil: 0, healAt: 0 },
    deaths: 0,
    deadUntil: 0,
    respawn: { level: respawn.level, position2D: { ...respawn.position2D } },
  }
}

export const isDead = (life: Life): boolean => life.health.now === 0

export function kill(simulation: Simulation, state: Ticking, life: Life, settings = lifeSettings): void {
  if (isDead(life)) return
  life.health.now = 0
  life.health.healAt = 0
  life.deaths += 1
  life.deadUntil = gameTick(state) + settings.deathTicks
  death(simulation, gameTick(state), settings.deathTicks)
  shake(simulation, 1)
  rumble(simulation, 1, 400)
}

export function hurt(
  simulation: Simulation,
  state: Ticking,
  life: Life,
  amount: number,
  settings = lifeSettings,
  from2D?: Vector2D,
): 'safe' | 'hurt' | 'died' {
  const { health: points } = life
  positive(amount)
  if (isDead(life) || gameTick(state) < points.safeUntil) return 'safe'
  hudEvent(simulation, 'hit')
  const strength = amount / points.most
  shake(simulation, strength)
  hitFlash(simulation, strength, from2D)
  rumble(simulation, strength)
  if (amount >= points.now) {
    kill(simulation, state, life, settings)
    return 'died'
  }
  points.now -= amount
  points.safeUntil = gameTick(state) + settings.safeTicks
  points.healAt = gameTick(state) + settings.healAfterTicks
  return 'hurt'
}

export function heal(simulation: Simulation, life: Life, amount: number): void {
  positive(amount)
  if (isDead(life)) return
  const { health: points } = life
  if (points.now < points.most) hudEvent(simulation, 'heal')
  points.now = Math.min(points.most, points.now + amount)
  if (points.now === points.most) points.healAt = 0
}

export function updateLife(
  simulation: Simulation,
  state: Ticking,
  life: Life,
  settings = lifeSettings,
): 'respawn' | null {
  const { health: points } = life
  if (isDead(life)) {
    if (gameTick(state) < life.deadUntil) return null
    life.deadUntil = 0
    simulation.trigger(Events.teleported, undefined)
    points.now = points.most
    points.safeUntil = gameTick(state) + settings.safeTicks
    return 'respawn'
  }
  if (points.now < points.most && gameTick(state) >= points.healAt) {
    heal(simulation, life, settings.healBy)
    if (points.now < points.most) points.healAt = gameTick(state) + settings.healEveryTicks
  }
  return null
}

export function keepDeaths(checkpoint: Life, lost: Life): void {
  checkpoint.deaths = Math.max(checkpoint.deaths, lost.deaths)
}

export function registerLifeActions<Subject>(
  manager: RuleManager<Subject>,
  read: (event: RuleEvent<Subject>) => Life,
): void {
  manager.registerAction(
    'life.hurt',
    (event, params) =>
      hurt(
        event.simulation,
        event,
        read(event),
        params['amount'] as number,
        lifeSettings,
        params['from2D'] as Vector2D | undefined,
      ),
    actions['life.hurt'],
  )
  manager.registerAction(
    'life.heal',
    (event, params) => heal(event.simulation, read(event), params['amount'] as number),
    actions['life.heal'],
  )
  manager.registerAction('life.kill', (event) => kill(event.simulation, event, read(event)), actions['life.kill'])
}
