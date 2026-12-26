import { inspectorProblems } from '../extensions/inspector.ts'
import { exportKind } from '../lib/export-settings.ts'
import { configuration } from '../extensions/configuration.ts'
import { context, type ToolModule } from '../lib/tool-module.ts'
import { runBuilds } from '../lib/builds.ts'
import { readerFor } from '../check-models/read-model.ts'
import { fileProblems } from '../check-content/packages/extensions.ts'
import { join } from 'node:path'
import { fail, ok } from '../lib/result.ts'
import { z } from 'zod'
import { hudProblems } from '../check-content/hud.ts'
import { themeProblems } from '../check-look/contrast.ts'
import { playerWords } from '../check-words/player-words.ts'
import { multiplayerProblems } from '../check-words/players.ts'
import { homeScreenProblems } from '../check-look/home-screen.ts'
import { ruleProblems } from '../check-content/rules.ts'
import { sectionProblems } from '../check-content/sections.ts'
import { tagProblems } from '../check-content/tags.ts'
import { shapelessProblems } from '../check-models/shapes.ts'
import { skillProblems } from '../check-words/packages/skills.ts'
import { playProblems, startProblems } from '../check-content/start.ts'
import { gameProblems } from '../check-game/check.ts'
import { type Loaded, wordProblems } from '../check-words/words.ts'
import type { Io } from '../lib/command-types.ts'
import { readFileSync } from 'node:fs'
import type { Manifest } from '@automataframework/core'
import { gate, keyProblem } from '../export/check.ts'
import { formProblems } from '../export/standard-form.ts'
import { graphOf, projectProblems, saveRepairs } from './references.ts'
import { readProject } from '../export/read-project.ts'
/** The content files a loaded game lists, with their text, for the checks that name a line. */
const contentFiles = (cwd: string, manifest: Manifest): Loaded[] =>
  manifest.content.map((entry) => {
    const text = readFileSync(join(cwd, 'public', entry.path), 'utf8')
    return { path: `public/${entry.path}`, kind: entry.kind, text, value: JSON.parse(text) as unknown }
  })

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: z.object({
    graph: z.boolean().optional().describe('Print the reference graph as JSON.'),
    fix: z
      .boolean()
      .optional()
      .describe('Put back any skill that was changed or is missing, and record which traits need others.'),
    write: z
      .boolean()
      .optional()
      .describe('Save every content file in the newest format and the standard form, each with its uid.'),
  }),
  async run(input: { graph?: boolean | undefined; fix?: boolean | undefined; write?: boolean | undefined }, io: Io) {
    const result = await inspectProject(input, io)
    return result.ok ? ok(result.value.report) : result
  },
}

type CheckInput = z.output<typeof check.input>
export async function inspectProject(input: CheckInput, io: Io, installed?: readonly ToolModule[]) {
  let config: Awaited<ReturnType<typeof configuration>>
  try {
    config = await configuration(io.cwd, installed)
    await runBuilds(config.builds, context(io))
  } catch (error) {
    return fail([
      {
        file: 'automata.config.ts',
        line: 1,
        message: String(error),
        fix: 'Correct the step and run automata check again.',
      },
    ])
  }
  const { modules, targets, on, tools } = config
  let gated = await gate(io.cwd, undefined, config)
  let project = readProject(io.cwd, gated.kinds, true)
  if (input.graph) {
    io.say(JSON.stringify(graphOf(io.cwd, project), null, 2))
    return ok({ report: null, project, targets, on, tools })
  }
  const repaired = input.write ? saveRepairs(io, gated, project) : undefined
  if (repaired && !repaired.ok) return repaired
  if (repaired?.value.changed.length) {
    gated = await gate(io.cwd, undefined, config)
    project = readProject(io.cwd, gated.kinds, true)
  }
  const form = gated.manifest ? formProblems(io.cwd, gated.kinds) : []
  const checked = gated.checked
  const files = checked ? contentFiles(io.cwd, checked) : []
  for (const file of files) {
    if (file.kind !== 'cameras3D') continue
    const rig = file.value as Record<string, unknown>
    if (['body', 'aim', 'extensions'].some((key) => rig[key] !== undefined))
      io.say(
        'Note: ' +
          file.path +
          ' names body, aim or extensions. These are inactive. The camera draws its simulation pose unchanged.',
      )
  }
  const looks = files.filter((file) => file.kind === 'look3D')
  if (looks.length) {
    const reader = await readerFor(io.cwd)
    for (const file of looks) {
      for (const note of reader?.lookNotes3D?.(file.value) ?? []) io.say('Note: ' + file.path + ' ' + note)
      const { filters } = file.value as { filters?: { name: string }[] }
      const grade = filters?.findIndex((entry) => entry.name === 'grade') ?? -1
      if (grade > 0 && filters?.slice(0, grade).some((entry) => !['crt', 'lcd'].includes(entry.name)))
        io.say(
          file.path +
            ': The 3D passes apply grade before every other scene filter. Move grade first to show the drawing order.',
        )
    }
  }
  const manifestText = gated.manifest ? readFileSync(join(io.cwd, 'public/automata.json'), 'utf8') : ''
  const words = playerWords(io.env)
  const settings = exportKind.schema.safeParse(project.files.get(exportKind.path)).data
  const problems = [
    ...gated.problems.map(words.schema),
    ...inspectorProblems(io, on, project.kinds),
    ...gated.keys.map(keyProblem),
    ...form,
    ...projectProblems(
      io.cwd,
      gated,
      project,
      form,
      modules.flatMap((module) => module.checks ?? []),
    ),
    ...(gated.manifest ? shapelessProblems(manifestText, gated.manifest, new Set(Object.keys(gated.kinds))) : []),
    ...(gated.manifest ? tagProblems(manifestText, gated.manifest, targets, settings) : []),
    ...(gated.manifest ? homeScreenProblems(io.cwd, manifestText) : []),
    ...files.filter((file) => file.kind === 'theme').flatMap((file) => themeProblems(file.path, file.text, file.value)),
    ...(checked ? wordProblems(io.cwd, checked, files, gated.extensions) : []),
    ...(checked ? fileProblems(files, checked, gated.extensions) : []),
    ...hudProblems(files, gated.extensions),
    ...ruleProblems(files, gated.extensions, io.say),
    ...sectionProblems(files),
    ...playProblems(files),
    ...multiplayerProblems(files, io.say, words),
    ...startProblems(io.cwd),
    ...skillProblems(io.cwd, input.fix === true, undefined, io.say),
    ...(await gameProblems(io.cwd, {
      gameId: gated.manifest?.id ?? '',
      on,
      files,
      extensions: gated.extensions,
      content: gated.loaded,
      fix: input.fix === true,
      say: io.say,
    })),
  ]
  if (problems.length > 0) return fail(problems)
  io.say('All good. The game is ready to play.')
  return ok({ report: repaired?.value ?? null, project, targets, on, tools })
}
