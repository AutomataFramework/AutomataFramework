import type { Result } from '@automataframework/core'
import { readFileSync, statSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { z } from 'zod'
import type { Io } from '../lib/command-types.ts'
import { issuesToProblems } from '../lib/issues-to-problems.ts'
import { fail, ok } from '../lib/result.ts'

export const roles = ['lead', 'designer', 'critic', 'builder', 'reviewer'] as const
export type Role = (typeof roles)[number]
export type Seat = { agent: string; command?: string[] }
export type TeamPlan = { mode: 'solo' } | { mode: 'team'; parallel: number; roles: Partial<Record<Role, Seat>> }

const seat = z.strictObject({
  agent: z.string().trim().min(1).max(80),
  command: z.array(z.string().min(1).max(400)).min(1).max(24).optional(),
})
export const teamSchema = z.discriminatedUnion('mode', [
  z.strictObject({ format: z.literal(1), mode: z.literal('solo') }),
  z.strictObject({
    format: z.literal(1),
    mode: z.literal('team'),
    parallel: z.number().int().min(1).max(8).default(2),
    roles: z.partialRecord(z.enum(roles), seat).refine((value) => Object.keys(value).length > 0),
  }),
])

export function teamFile(env: Io['env']): string | undefined {
  const home = env.HOME || env.USERPROFILE
  const folder = env.XDG_CONFIG_HOME || (home && join(home, '.config'))
  return folder && isAbsolute(folder) ? join(folder, 'automata', 'team.json') : undefined
}

const problem = (message: string) => fail([{ file: 'team.json', line: 1, message, fix: '' }])

export function readTeam(env: Io['env']): Result<TeamPlan> {
  const file = teamFile(env)
  if (!file) return ok({ mode: 'solo' })
  let source: string
  try {
    const info = statSync(file, { throwIfNoEntry: false })
    if (!info) return ok({ mode: 'solo' })
    if (process.platform !== 'win32' && (info.mode & 0o077) !== 0) return problem('Run chmod 600 on team.json.')
    if (!info.isFile()) return problem('Use a regular file for team.json.')
    source = readFileSync(file, 'utf8')
  } catch {
    return problem('Cannot read team.json.')
  }

  let value: unknown
  try {
    value = JSON.parse(source)
  } catch {
    return problem('team.json is not JSON.')
  }
  const parsed = teamSchema.safeParse(value)
  if (!parsed.success) {
    const issues = issuesToProblems('team.json', parsed.error.issues, () => 1)
    return fail(
      issues.map(({ file: name, line, path, message, keys }) => ({
        file: name,
        line,
        message: keys ? 'Unknown field in team.json.' : message,
        fix: path.length ? `Check ${path.join('.')}.` : 'Check the fields in team.json.',
      })),
    )
  }
  const plan = parsed.data
  if (plan.mode === 'solo') return ok({ mode: 'solo' })
  const assignments: Partial<Record<Role, Seat>> = {}
  for (const role of roles) {
    const entry = plan.roles[role]
    if (!entry) continue
    const { agent, command } = entry
    assignments[role] = command ? { agent, command } : { agent }
  }
  return ok({ mode: 'team', parallel: plan.parallel, roles: assignments })
}
