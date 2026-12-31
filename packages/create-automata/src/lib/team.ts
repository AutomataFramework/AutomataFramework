import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'

export const roles = ['designer', 'critic', 'builder', 'reviewer'] as const
type Role = (typeof roles)[number]
export type Seats = Partial<Record<Role, string>>

export function teamFile(env: Record<string, string | undefined>): string | undefined {
  const home = env.HOME || env.USERPROFILE
  const folder = env.XDG_CONFIG_HOME || (home && join(home, '.config'))
  return folder && isAbsolute(folder) ? join(folder, 'automata', 'team.json') : undefined
}

export function writeTeam(file: string, seats: Seats): boolean {
  const assignments: Partial<Record<Role, { agent: string }>> = {}
  for (const role of roles) {
    const agent = seats[role]?.trim().slice(0, 80)
    if (agent) assignments[role] = { agent }
  }
  const settings = Object.keys(assignments).length
    ? { format: 1, mode: 'team', parallel: 2, roles: assignments }
    : { format: 1, mode: 'solo' }
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  try {
    writeFileSync(file, JSON.stringify(settings) + '\n', { mode: 0o600, flag: 'wx' })
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw error
  }
}
