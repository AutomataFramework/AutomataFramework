import { automataBase } from '@automataframework/base-figures'
import type { Fitting3D } from '../garment-drape/fitting.ts'
import { projectFigure3D } from '../base-figure/load.ts'
import { checkTemplate } from '../template-validation/command.ts'
import { samplePose } from './pose.ts'
import { bakeFigure3D, authorRecord } from './author.ts'
import { randomUUID } from 'node:crypto'
import { mkdirSync, renameSync, writeFileSync, rmSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { inside, listing, publicFolder, read } from '../recipe/files.ts'
import { canonicalFiles, parseJson, type Manifest, type Problem, type Result } from '@automataframework/core'
import { z } from 'zod'
import { baseSchema3D, controlLimits } from '../recipe/controls.ts'
import { validateAppearance } from '../recipe-files/palette.ts'

type Io = { cwd: string; say(line: string): void }
const limitsInput = z.object({
  base: baseSchema3D.default(automataBase[0].id).describe('Choose a base figure template id.'),
})
const checkInput = z.object({
  path: z.string().min(1).optional().describe('A game folder, recipe JSON file or listed appearance id.'),
})
function check(cwd: string, path = '.'): Result<string[]> {
  const ids: string[] = []
  const problems: Problem[] = []
  function recipe(folder: string, file: string, expected?: string) {
    const source = read(folder, file)
    const directory = !expected && file.startsWith('public/') ? inside(folder, 'public') : folder
    const result = validateAppearance(source, file, directory)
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
    if (path.endsWith('.json')) recipe(root, path)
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
          recipe(folder, entry.path, entry.id)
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
const identifier = z.string().regex(/^[a-z][a-z0-9-]*$/)
const authorInput = z.object({ id: identifier.optional().describe('Build only this appearance id.') })
const recordInput = z.object({ id: identifier.describe('Choose an authored appearance id.') })
const failure = (file: string, message: string): Problem => ({
  file,
  line: 1,
  message,
  fix: 'Run `automata figure author`.',
})
function compile(folder: string, entry: { id: string; path: string }, fittings: Map<string, Fitting3D>) {
  const result = validateAppearance(read(folder, entry.path), entry.path, folder)
  if (!result.ok) return result
  if (result.value.id !== entry.id) throw Error()
  return bakeFigure3D(fittings, result.value.base, result.value, folder)
}
/**
 * Checks authored figure assets against their content records.
 * @param cwd - Game project directory.
 * @param content - Content definitions to inspect.
 */
export function checkAuthored(cwd: string, content: Manifest['content']): Problem[] {
  const fittings = new Map<string, Fitting3D>()
  return content
    .filter((entry) => entry?.kind === 'appearance3D')
    .flatMap((entry) => {
      const file = 'built/' + entry.id + '.glb'
      try {
        const folder = inside(realpathSync(cwd), 'public')
        const result = compile(folder, entry, fittings)
        if (!result.ok) return result.problems
        if (readFileSync(inside(folder, file)).equals(result.value.bytes)) return []
      } catch {
        return [failure(file, 'Cannot read the recipe or authored figure.')]
      }
      return [failure(file, 'The authored figure no longer matches its base and recipe.')]
    })
}
function save(folder: string, name: string, data: string | Uint8Array) {
  const temporary = join(folder, randomUUID())
  try {
    writeFileSync(temporary, data, { flag: 'wx' })
    renameSync(temporary, join(folder, name))
  } finally {
    rmSync(temporary, { force: true })
  }
}
export function authorGame3D(io: Io, id?: string): Result<null> {
  const file = 'automata.json'
  try {
    const folder = inside(realpathSync(io.cwd), 'public')
    const manifest = JSON.parse(read(folder, file)) as Manifest
    const entries = manifest.content.filter((entry) => entry.kind === 'appearance3D' && (!id || id === entry.id))
    if (!entries.length) return { ok: false, problems: [failure(file, 'No matching appearance is listed.')] }
    const built = join(folder, 'built')
    mkdirSync(built, { recursive: true })
    if (realpathSync(built) !== built) throw Error()
    let changed = false
    manifest.assets ??= []
    const fittings = new Map<string, Fitting3D>()
    for (const entry of entries) {
      const result = compile(folder, entry, fittings)
      if (!result.ok) return result
      const name = entry.id
      const figure = { kind: 'figure3D', id: name + '-figure', path: 'built/' + name + '.json' }
      const asset = { kind: 'model3D', id: name + '-body', path: 'built/' + name + '.glb', role: 'figure' } as const
      function register<Row extends { id: string; path: string; kind: string }>(list: Row[], item: Row) {
        const prior = list.find((row) => row.id === item.id || row.path === item.path)
        if (prior && (prior.id !== item.id || prior.path !== item.path || prior.kind !== item.kind)) throw Error()
        if (!prior) {
          list.push(item)
          changed = true
        }
      }
      register(manifest.content, figure)
      register(manifest.assets, asset)
      save(built, name + '.glb', result.value.bytes)
      const bake = { count: 48000, interpolateBindings: true, density: { face: 6, hands: 3 } }
      const mesh = { format: 1, kind: figure.kind, id: figure.id, model: asset.id, surface: 'mesh', bake }
      save(built, name + '.json', JSON.stringify(mesh, null, 2) + '\n')
      io.say('Authored ' + name + '.')
    }
    if (changed) {
      const text = JSON.stringify(manifest, null, 2) + '\n'
      save(folder, file, canonicalFiles({ [file]: text }, {})[file] ?? text)
    }
    return { ok: true, value: null }
  } catch {
    return { ok: false, problems: [failure(file, 'Check the recipe ids and writable output paths in public.')] }
  }
}

/** Lists the character authoring commands and their tool names. */
export const commands = [
  {
    name: 'validate-template',
    tool: 'validate_template',
    summary: 'Check a base figure template, its rig, skin and clothing. Print the measurements.',
    input: z.object({ id: identifier.describe('The id of a base figure template.') }),
    async run({ id }: { id: string }, io: Io) {
      const result = await checkTemplate(io.cwd, id)
      if (!result.ok) return result
      io.say(result.value)
      return { ok: true as const, value: null }
    },
  },
  {
    name: 'figure limits',
    tool: 'figure_limits',
    summary: 'Show the minimum, neutral and maximum for every body and face control.',
    input: limitsInput,
    async run({ base }: z.infer<typeof limitsInput>, io: Io) {
      try {
        const figure = projectFigure3D(publicFolder(io.cwd), base)
        const limits = controlLimits(typeof figure === 'string' ? figure : figure.template)
        io.say(JSON.stringify(limits, null, 2))
        return { ok: true as const, value: null }
      } catch {
        return {
          ok: false as const,
          problems: [
            {
              file: 'automata.json',
              line: 1,
              message: 'Cannot read base figure "' + base + '".',
              fix: 'Choose a listed or supplied template.',
            },
          ],
        }
      }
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
  {
    name: 'figure author',
    tool: 'figure_author',
    summary: 'Build one or all appearance recipes as skinned figures.',
    input: authorInput,
    async run({ id }: z.infer<typeof authorInput>, io: Io) {
      return authorGame3D(io, id)
    },
  },
  {
    name: 'figure record',
    tool: 'figure_record',
    summary: 'Print the source hashes and mesh counts of an authored figure.',
    input: recordInput,
    async run({ id }: z.infer<typeof recordInput>, io: Io) {
      const file = 'public/built/' + id + '.glb'
      try {
        const record = authorRecord(readFileSync(inside(realpathSync(io.cwd), file)))
        io.say(JSON.stringify(record, null, 2))
        return { ok: true as const, value: null }
      } catch {
        return { ok: false as const, problems: [failure(file, 'Cannot read the authored figure.')] }
      }
    },
  },
  {
    name: 'figure pose',
    tool: 'figure_pose',
    summary: 'Print joint positions every 30 ticks during a two-second walk and wave.',
    input: recordInput,
    async run({ id }: z.infer<typeof recordInput>, io: Io) {
      const file = 'public/built/' + id + '.glb'
      try {
        io.say(samplePose(id, readFileSync(inside(realpathSync(io.cwd), file))))
        return { ok: true as const, value: null }
      } catch {
        return { ok: false as const, problems: [failure(file, 'Cannot pose the authored figure.')] }
      }
    },
  },
]
