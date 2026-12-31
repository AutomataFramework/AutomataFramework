import { z } from 'zod'
import type { Io } from '../lib/command-types.ts'
import { readTeam, roles, type Role, type Seat } from './settings.ts'

function assignment(role: Role, seat: Seat | undefined): string {
  if (!seat) return role === 'critic' || role === 'reviewer' ? 'this agent, started fresh' : 'this agent'
  return seat.command ? `${seat.agent}, run ${JSON.stringify(seat.command)}` : seat.agent
}

export const team = {
  summary: 'See whether one agent or a team builds the game, and who plays each role.',
  input: z.strictObject({}),
  async run(_input: object, io: Io) {
    const result = readTeam(io.env)
    if (!result.ok) return result
    const plan = result.value
    if (plan.mode === 'solo') {
      io.say('One agent plays every role. Start the critic and the reviewer fresh each time.')
    } else {
      io.say(`A team builds this game. Up to ${plan.parallel} builders work at once.`)
      for (const role of roles) io.say(`${role}: ${assignment(role, plan.roles[role])}`)
    }
    return result
  },
}
