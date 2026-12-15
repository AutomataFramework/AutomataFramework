import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Manifest, type Problem, loadGame } from '@automataframework/core'
import { fail, ok } from '../../lib/result.ts'
import { z } from 'zod'
import { themeProblems } from '../check/contrast.ts'
import { layoutProblems } from '../check/layout.ts'
import { sectionProblems } from '../check/sections.ts'
import { skillProblems } from '../check/skills.ts'
import { playProblems, startProblems } from '../check/start.ts'
import { systemProblems } from '../check/systems.ts'
import { type Loaded, wordProblems } from '../check/words.ts'
import { type KeyHit, scanFolder } from '../keys/find-keys.ts'
import type { Io } from './registry.ts'

export type Gate = { problems: Problem[]; keys: KeyHit[]; manifest: Manifest | undefined }

/** What stops a game going on a link: a mistake in its files, or a file that looks like it holds a key. */
export async function gate(cwd: string): Promise<Gate> {
  // A game's own files live in its `public/` folder, so they are in the built game too.
  const loaded = await loadGame((path) => readFile(join(cwd, 'public', path), 'utf8'))
  const keys = scanFolder(cwd)
  return loaded.ok
    ? { problems: [], keys, manifest: loaded.value.manifest }
    : {
        problems: loaded.problems.map((found) => ({
          file: `public/${found.file}`,
          line: found.line,
          message: found.message,
          fix: found.fix,
        })),
        keys,
        manifest: undefined,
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

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: z.object({ fix: z.boolean().optional().describe('Put back any skill that was changed or is missing.') }),
  /**
   * Every content file, each in its folder (config/, screens/, content/), the theme's contrast, every word in every
   * language, a flow that plays, keys, the skills, how the game starts and the systems' order.
   */
  async run(input: { fix?: boolean | undefined }, io: Io) {
    const gated = await gate(io.cwd)
    const files = gated.manifest ? contentFiles(io.cwd, gated.manifest) : []
    const problems = [
      ...gated.problems,
      ...gated.keys.map(keyProblem),
      ...(gated.manifest
        ? layoutProblems(readFileSync(join(io.cwd, 'public/automata.json'), 'utf8'), gated.manifest.content)
        : []),
      ...files
        .filter((file) => file.kind === 'theme')
        .flatMap((file) => themeProblems(file.path, file.text, file.value)),
      ...(gated.manifest ? wordProblems(io.cwd, gated.manifest, files) : []),
      ...sectionProblems(files),
      ...playProblems(files),
      ...startProblems(io.cwd),
      ...skillProblems(io.cwd, input.fix === true, undefined, io.say),
      ...(await systemProblems(io.cwd)),
    ]
    if (problems.length > 0) return fail(problems)
    io.say('All good. The game is ready to play.')
    return ok(null)
  },
}
