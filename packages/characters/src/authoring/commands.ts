import { automataBase } from '@automataframework/base-figures'
import type { Fitting3D } from '../garment-drape/fitting.ts'
import { projectFigure3D, suppliedTemplate } from '../base-figure/load.ts'
import { checkTemplate } from '../template-validation/command.ts'
import { samplePose } from './pose.ts'
import { bakeFigure3D, authorRecord } from './author.ts'
import { type FigureFiles, listing, readText } from '../recipe-files/files.ts'
import { canonicalFiles, parseJson, type Manifest, type Problem, type Result } from '@automataframework/core'
import { z } from 'zod'
import { baseSchema3D, controlLimits } from '../recipe/controls.ts'
import { validateAppearance } from '../recipe-files/palette.ts'

type Io = { readonly files: FigureFiles; say(line: string): void }
const limitsInput = z.object({
  base: baseSchema3D.default(automataBase[0].id).describe('Choose a base figure template id.'),
})
const checkInput = z.object({
  path: z.string().min(1).optional().describe('A game folder, recipe JSON file or listed appearance id.'),
})
// oxlint-disable no-await-in-loop -- preserve manifest order, with one model in memory and the manifest written last.
async function check({ project }: FigureFiles, path = '.'): Promise<Result<string[]>> {
  const ids: string[] = []
  const problems: Problem[] = []
  async function recipe(file: string, expected?: string) {
    if (!file.endsWith('.json')) throw Error()
    const source = await readText(project, expected === undefined ? file.replace(/^public\//, '') : file)
    const result = await validateAppearance(source, file, project)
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
    if (path.endsWith('.json')) await recipe(path)
    else {
      const id = path === '.' ? undefined : path
      file = 'public/automata.json'
      const parsed = parseJson(await readText(project, 'automata.json'))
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
          await recipe(entry.path, entry.id)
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
async function compile(files: FigureFiles, entry: { id: string; path: string }, fittings: Map<string, Fitting3D>) {
  if (!entry.path.endsWith('.json')) throw Error()
  const result = await validateAppearance(await readText(files.project, entry.path), entry.path, files.project)
  if (!result.ok) return result
  if (result.value.id !== entry.id) throw Error()
  return bakeFigure3D(fittings, result.value.base, result.value, files)
}
/**
 * Checks authored figure assets against their content records.
 * @param files - Project and supplied figure files.
 * @param content - Content definitions to inspect.
 */
export async function checkAuthored(files: FigureFiles, content: Manifest['content']): Promise<Problem[]> {
  const fittings = new Map<string, Fitting3D>()
  const problems: Problem[] = []
  for (const entry of content) {
    if (entry?.kind !== 'appearance3D') continue
    const file = 'built/' + entry.id + '.glb'
    try {
      const result = await compile(files, entry, fittings)
      if (!result.ok) problems.push(...result.problems)
      else {
        const bytes = await files.project.read(file)
        const expected = result.value.bytes
        if (bytes.length !== expected.length || bytes.some((byte, index) => byte !== expected[index]))
          problems.push(failure(file, 'The authored figure no longer matches its base and recipe.'))
      }
    } catch {
      problems.push(failure(file, 'Cannot read the recipe or authored figure.'))
    }
  }
  return problems
}

export async function authorGame3D(io: Io, id?: string): Promise<Result<null>> {
  const file = 'automata.json'
  try {
    const { project } = io.files
    const encode = new TextEncoder()
    const manifest = JSON.parse(await readText(project, file)) as Manifest
    const entries = manifest.content.filter((entry) => entry.kind === 'appearance3D' && (!id || id === entry.id))
    if (!entries.length) return { ok: false, problems: [failure(file, 'No matching appearance is listed.')] }
    let changed = false
    manifest.assets ??= []
    const fittings = new Map<string, Fitting3D>()
    for (const entry of entries) {
      const result = await compile(io.files, entry, fittings)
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
      await project.writeWhole(asset.path, result.value.bytes)
      const bake = { count: 48000, interpolateBindings: true, density: { face: 6, hands: 3 } }
      const mesh = { format: 1, kind: figure.kind, id: figure.id, model: asset.id, surface: 'mesh', bake }
      await project.writeWhole(figure.path, encode.encode(JSON.stringify(mesh, null, 2) + '\n'))
      io.say('Authored ' + name + '.')
    }
    if (changed) {
      const text = JSON.stringify(manifest, null, 2) + '\n'
      await project.writeWhole(file, encode.encode(canonicalFiles({ [file]: text }, {})[file] ?? text))
    }
    return { ok: true, value: null }
  } catch {
    return { ok: false, problems: [failure(file, 'Check the recipe ids and writable output paths in public.')] }
  }
}

// oxlint-enable no-await-in-loop
/** Lists the character authoring commands and their tool names. */
export const commands = [
  {
    name: 'validate-template',
    tool: 'validate_template',
    summary: 'Check a base figure template, its rig, skin and clothing. Print the measurements.',
    input: z.object({ id: identifier.describe('The id of a base figure template.') }),
    async run({ id }: { id: string }, io: Io) {
      const result = await checkTemplate(io.files, id)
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
        const figure = await projectFigure3D(io.files.project, base)
        const limits = controlLimits(
          typeof figure === 'string' ? await suppliedTemplate(io.files.supplied, figure) : figure.template,
        )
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
      const result = await check(io.files, path)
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
        const record = authorRecord(await io.files.project.read('built/' + id + '.glb'))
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
        io.say(samplePose(id, await io.files.project.read('built/' + id + '.glb')))
        return { ok: true as const, value: null }
      } catch {
        return { ok: false as const, problems: [failure(file, 'Cannot pose the authored figure.')] }
      }
    },
  },
]
