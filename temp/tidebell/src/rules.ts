import { type Command, gameTick } from '@automataframework/core'
import { type DifficultyFile, difficultyOf, setDifficulty } from '@automataframework/extensions/difficulty'
import { type LifeSettings, lifeSettings } from '@automataframework/extensions/life'
import type { Play } from './things.ts'

/** Hearts come back only at a lamp. A fall takes well under a second to get up from. */
export const lifeRules: LifeSettings = {
  ...lifeSettings,
  safeTicks: 80,
  healAfterTicks: 1_000_000,
  deathTicks: 46,
}

const settings = {
  calm: { hearts: 6, flags: 9, dark: 0.42 },
  keen: { hearts: 4, flags: 3, dark: 0.56 },
  storm: { hearts: 2, flags: 1, dark: 0.7 },
}

export function challenge(simulation: Play) {
  const file = simulation.content<DifficultyFile>('difficulty', 'sea-state')
  return settings[difficultyOf(file, simulation.game.rules) as keyof typeof settings]
}

/** The difficulty the player picks reaches a run through this command, before the run or in the middle of it. */
export function command(simulation: Play, { name, params }: Command) {
  if (name !== 'difficulty.set') return
  const { game } = simulation
  const file = simulation.content<DifficultyFile>('difficulty', 'sea-state')
  if (!setDifficulty(file, game.rules, String(params?.['level']))) return
  const { hearts, flags } = challenge(simulation)
  const { health } = game.life
  health.most = hearts
  health.now = gameTick(simulation) < 2 ? hearts : Math.min(health.now, hearts)
  game.flags = gameTick(simulation) < 2 ? flags : Math.min(game.flags, flags)
}
