import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Extension, type Manifest, type Problem, coreKinds, loadGame } from '@automataframework/core'
import { fail, ok } from '../../lib/result.ts'
import { z } from 'zod'
import { listedExtensions } from '../check/extensions.ts'
import { hudProblems } from '../check/hud.ts'
import { themeProblems } from '../check/contrast.ts'
import { playerWords } from '../check/player-words.ts'
import { multiplayerProblems } from '../check/players.ts'
import { homeScreenProblems } from '../check/home-screen.ts'
import { layoutProblems } from '../check/layout.ts'
import { walkProblems } from '../check/paths.ts'
import { inventoryProblems } from '../check/inventory.ts'
import { ruleProblems } from '../check/rules.ts'
import { sectionProblems } from '../check/sections.ts'
import { shapelessProblems } from '../check/shapes.ts'
import { shellKindsFor } from '../check/shell.ts'
import { skillProblems } from '../check/skills.ts'
import { playProblems, startProblems } from '../check/start.ts'
import { statsAndMapProblems } from '../check/stats-maps.ts'
import { systemProblems } from '../check/systems.ts'
import { type Loaded, wordProblems } from '../check/words.ts'
import { type KeyHit, scanFolder } from '../keys/find-keys.ts'
import type { Io } from './registry.ts'

export type Gate = { problems: Problem[]; keys: KeyHit[]; manifest: Manifest | undefined; known: Set<string> }

/** What stops a game going on a link: a mistake in its files, or a file that looks like it holds a key. */
export async function gate(cwd: string, supplied?: readonly Extension[]): Promise<Gate> {
  // A game's own files live in its `public/` folder, so they are in the built game too.
  // The shell's kinds, read beside the game, are checked here as the running game checks them.
  const extensions = supplied ?? (await listedExtensions(cwd))
  const kinds = await shellKindsFor(cwd)
  const known = new Set([...Object.keys(coreKinds), ...Object.keys(kinds)])
  const loaded = await loadGame((path) => readFile(join(cwd, 'public', path), 'utf8'), undefined, { kinds, extensions })
  const keys = scanFolder(cwd)
  return loaded.ok
    ? { problems: [], keys, manifest: loaded.value.manifest, known }
    : {
        problems: loaded.problems.map((found) => ({
          file: `public/${found.file}`,
          line: found.line,
          message: found.message,
          fix: found.fix,
        })),
        keys,
        manifest: undefined,
        known,
      }
}

const keyProblem = (hit: KeyHit): Problem => ({
  file: hit.file,
  line: hit.line,
  message: `This looks like ${hit.kind}.`,
  fix: 'Take it out of the file and keep it somewhere private.',
})

export const describe = (gated: Gate): string[] =>
  [...gated.problems, ...gated.keys.map(keyProblem)].map(
    (problem) => `${problem.file}, line ${problem.line}: ${problem.message} ${problem.fix}`,
  )

/** The content files a loaded game lists, with their text, for the checks that name a line. */
const contentFiles = (cwd: string, manifest: Manifest): Loaded[] =>
  manifest.content.map((entry) => {
    const path = `public/${entry.path}`
    const text = readFileSync(join(cwd, path), 'utf8')
    return { path, kind: entry.kind, text, value: JSON.parse(text) as unknown }
  })

const top = (cwd: string): string => readFileSync(join(cwd, 'public/automata.json'), 'utf8')

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: z.object({ fix: z.boolean().optional().describe('Put back any skill that was changed or is missing.') }),
  /**
   * Every content file, each in its folder (config/, screens/, content/), the theme's contrast, every word in every
   * language, a flow that plays, keys, the skills, how the game starts and the systems' order.
   */
  async run(input: { fix?: boolean | undefined }, io: Io) {
    const extensions = await listedExtensions(io.cwd)
    const gated = await gate(io.cwd, extensions)
    const files = gated.manifest ? contentFiles(io.cwd, gated.manifest) : []
    const manifestText = gated.manifest ? top(io.cwd) : ''
    const words = playerWords(io.env)
    const problems = [
      ...gated.problems.map(words.schema),
      ...gated.keys.map(keyProblem),
      ...(gated.manifest ? layoutProblems(manifestText, gated.manifest.content) : []),
      ...(gated.manifest ? shapelessProblems(manifestText, gated.manifest, gated.known) : []),
      ...(gated.manifest ? homeScreenProblems(io.cwd, manifestText) : []),
      ...files
        .filter((file) => file.kind === 'theme')
        .flatMap((file) => themeProblems(file.path, file.text, file.value)),
      ...(gated.manifest ? wordProblems(io.cwd, gated.manifest, files) : []),
      ...(gated.manifest ? inventoryProblems(files, gated.manifest) : []),
      ...hudProblems(files, extensions),
      ...ruleProblems(files, io.say),
      ...walkProblems(files),
      ...statsAndMapProblems(files),
      ...sectionProblems(files),
      ...playProblems(files),
      ...multiplayerProblems(files, io.say, words),
      ...startProblems(io.cwd),
      ...skillProblems(io.cwd, input.fix === true, undefined, io.say),
      ...(await systemProblems(io.cwd)),
    ]
    if (problems.length > 0) return fail(problems)
    io.say('All good. The game is ready to play.')
    return ok(null)
  },
}
