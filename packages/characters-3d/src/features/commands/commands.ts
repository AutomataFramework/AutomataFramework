import { readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { parseJson, type Problem, type Result } from '@automataframework/core'
import { z } from 'zod'
import { baseSchema3D, controlLimits3D } from '../appearance-schema/controls.ts'
import { validateAppearance3D } from '../appearance-schema/schema.ts'

type Io = { cwd: string; say(line: string): void }
const limitsInput = z.object({
  base: baseSchema3D.default('automata-boy').describe('Choose automata-boy or automata-girl.'),
})
const checkInput = z.object({
  path: z.string().min(1).optional().describe('A game folder, recipe JSON file or listed appearance id.'),
})
const listing = z.object({ content: z.array(z.object({ kind: z.string(), id: z.string(), path: z.string() })) })

function inside(root: string, path: string) {
  const target = realpathSync(resolve(root, path))
  const name = relative(root, target)
  if (name === '..' || name.startsWith('..' + sep) || isAbsolute(name)) throw new Error()
  return target
}

function read(root: string, path: string) {
  const target = inside(root, path)
  if (!target.endsWith('.json') || !statSync(target).isFile()) throw new Error()
  return readFileSync(target, 'utf8')
}

function check(cwd: string, path = '.'): Result<string[]> {
  const ids: string[] = []
  const problems: Problem[] = []
  function recipe(source: string, file: string, expected?: string) {
    const result = validateAppearance3D(source, file)
    if (!result.ok) problems.push(...result.problems)
    else if (expected !== undefined && expected !== result.value.id) {
      const parsed = parseJson(source)
      problems.push({
        file,
        line: parsed.ok ? parsed.lineOf(['id']) : 1,
        message: 'The appearance id does not match the game file list.',
        fix: `Set "id" to "${expected}".`,
      })
    } else ids.push(result.value.id)
  }
  let file = path
  try {
    const root = realpathSync(cwd)
    if (path.endsWith('.json')) recipe(read(root, path), path)
    else {
      const id =
        /^[a-z][a-z0-9-]*$/.test(path) && !statSync(join(root, path), { throwIfNoEntry: false }) ? path : undefined
      const game = id ? root : inside(root, path)
      file = 'public/automata.json'
      const folder = inside(game, 'public')
      const parsed = parseJson(read(folder, 'automata.json'))
      const manifest = listing.safeParse(parsed.ok ? parsed.value : null)
      if (!parsed.ok || !manifest.success)
        return {
          ok: false,
          problems: [
            {
              file,
              line: parsed.ok ? parsed.lineOf(['content']) : parsed.line,
              message: 'The game file list is unreadable.',
              fix: 'List each content file with its id, kind and path.',
            },
          ],
        }
      for (const [index, entry] of manifest.data.content.entries()) {
        if (entry.kind !== 'appearance3D' || (id && id !== entry.id)) continue
        try {
          recipe(read(folder, entry.path), entry.path, entry.id)
        } catch {
          problems.push({
            file,
            line: parsed.lineOf(['content', index, 'path']),
            message: `The game cannot read ${entry.path}.`,
            fix: 'Choose a readable JSON file inside public.',
          })
        }
      }
      if (!ids.length && !problems.length)
        problems.push({
          file,
          line: parsed.lineOf(['content']),
          message: 'No matching appearance is listed.',
          fix: 'List an appearance3D recipe in the game file list.',
        })
    }
  } catch {
    problems.push({
      file,
      line: 1,
      message: 'Cannot read this path.',
      fix: 'Choose a game folder or JSON file inside the working folder.',
    })
  }
  return problems.length ? { ok: false, problems } : { ok: true, value: ids }
}

export const commands3D = [
  {
    name: 'figure limits',
    tool: 'figure_limits',
    summary: 'Show the minimum, neutral and maximum for every body and face control.',
    input: limitsInput,
    async run({ base }: z.infer<typeof limitsInput>, io: Io) {
      const limits = controlLimits3D(base)
      io.say(JSON.stringify(limits, null, 2))
      return { ok: true as const, value: null }
    },
  },
  {
    name: 'figure check',
    tool: 'figure_check',
    summary: 'Check appearance recipes without writing files.',
    input: checkInput,
    async run({ path }: z.infer<typeof checkInput>, io: Io) {
      const result = check(io.cwd, path)
      if (result.ok) io.say('Checked ' + result.value.join(', ') + '.')
      return result
    },
  },
]
