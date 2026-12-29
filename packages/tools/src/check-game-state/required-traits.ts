import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type EnginePlan, type Problem, parseJson } from '@automataframework/core'
import { z } from 'zod'
import { type CodeFile, gameFile, placeOfName } from './code.ts'

const file = 'required-traits.json'
const recordSchema = z.strictObject({
  format: z.literal(1),
  /** The version of saved worlds that the traits belong to. */
  world: z.int().positive(),
  traits: z.record(z.string(), z.array(z.string())),
})
type Recorded = z.infer<typeof recordSchema>

function recordOf({ traits, requiredTraits, versions }: EnginePlan): Recorded {
  const steps = versions.filter(({ part }) => part === 'world').map(({ from }) => from + 1)
  const names = [...traits.keys()].toSorted()
  return {
    format: 1,
    world: Math.max(1, ...steps),
    traits: Object.fromEntries(names.map((name) => [name, [...(requiredTraits[name] ?? [])]])),
  }
}

/** A trait that starts to require another changes what a save holds, so old saves need a step to the new form. */
export function requiredTraitProblems(
  cwd: string,
  plan: EnginePlan,
  code: readonly CodeFile[],
  fix: boolean,
  say: (message: string) => void,
): Problem[] {
  const path = join(cwd, file)
  const now = recordOf(plan)
  if (!existsSync(path)) {
    if (!Object.keys(plan.requiredTraits).length) return []
  } else {
    const parsed = parseJson(readFileSync(path, 'utf8'))
    const read = recordSchema.safeParse(parsed.ok ? parsed.value : undefined)
    if (!read.success)
      return [{ file, line: 1, message: 'I could not read it.', fix: 'Bring back the last version that worked.' }]
    const last = read.data
    if (JSON.stringify(last) === JSON.stringify(now)) return []
    const problems = Object.entries(last.traits).flatMap(([name, before]) => {
      const added = now.traits[name]?.filter((need) => !before.includes(need)) ?? []
      if (!added.length || now.world > last.world) return []
      const place = placeOfName(code, name) ?? { file: gameFile, line: 1 }
      return {
        file: place.file,
        line: place.line,
        message: `The trait "${name}" now also requires ${added.map((need) => `"${need}"`).join(' and ')}, which older saves do not hold.`,
        fix: `Add { part: 'world', from: ${now.world}, step } to \`versions\` in \`defineGame\`.`,
      }
    })
    if (problems.length) return problems
  }
  if (fix) writeFileSync(path, JSON.stringify(now, null, 2) + '\n')
  else say(`The required traits differ from ${file}. Run automata check --fix to record them, and keep that file.`)
  return []
}
