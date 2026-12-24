import type { BakeRequest } from '../check-models/bake.ts'
import { formProblems, saveStandardForm } from './standard-form.ts'
import { scenesFor, coreText } from '../check-models/models.ts'
import type { KindMap } from '../check-models/read-model.ts'
import { beside } from '../lib/beside.ts'
import { extensionsFor, fileProblems } from '../check-content/packages/extensions.ts'
import { readFile } from 'node:fs/promises'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  type ContentSet,
  type Extension,
  kindsOf,
  type Manifest,
  type Problem,
  contentSet,
  coreKinds,
  createSimulationHost,
  loadGame,
} from '@automataframework/core'
import { fail, ok } from '../lib/result.ts'
import { z } from 'zod'
import { hudProblems } from '../check-content/hud.ts'
import { themeProblems } from '../check-look/contrast.ts'
import { playerWords } from '../check-words/player-words.ts'
import { multiplayerProblems } from '../check-words/players.ts'
import { homeScreenProblems } from '../check-look/home-screen.ts'
import { layoutProblems } from '../check-look/layout.ts'
import { ruleProblems } from '../check-content/rules.ts'
import { sectionProblems } from '../check-content/sections.ts'
import { tagProblems } from '../check-content/tags.ts'
import { shapelessProblems } from '../check-models/shapes.ts'
import { shellKindsFor } from '../check-models/packages/shell.ts'
import { skillProblems } from '../check-words/packages/skills.ts'
import { playProblems, startProblems } from '../check-content/start.ts'
import { gameProblems } from '../check-game/check.ts'
import { type Loaded, wordProblems } from '../check-words/words.ts'
import { type KeyHit, scanFolder } from '../check-content/find-keys.ts'
import type { Io } from '../lib/command-types.ts'
export type Gate = {
  extensions: Extension[]
  problems: Problem[]
  keys: KeyHit[]
  manifest: Manifest | undefined
  loaded: ContentSet | undefined
  /** Every kind of file that the game may list, besides its own. */
  kinds: KindMap
}
/** What stops a game going on a link: a mistake in its files, or a file that looks like it holds a key. */
export async function gate(cwd: string, request?: BakeRequest): Promise<Gate> {
  const { extensions, problems, inspect, content, listedAssets } = await extensionsFor(cwd)
  const scenes = await scenesFor(cwd, request)
  const kinds = { ...(await shellKindsFor(cwd, extensions)), ...scenes.kinds }
  const sectors = Array.isArray(content) && content.some((entry) => entry?.kind === 'sectors3D')
  const assets = ['models', 'textures', 'sounds'].some((kind) => {
    const root = join(cwd, 'public', kind)
    return existsSync(root) && readdirSync(root).some((name) => !listedAssets.has(kind + '/' + name))
  })
  if (sectors || assets) {
    type Builder = {
      checkAssets3D(cwd: string, listed: Set<string>): Problem[]
      sectorsKinds3D: KindMap
      checkBuiltEnvironment3D(cwd: string, content: Manifest['content']): Problem[]
    }
    const builder = await beside<Builder>(cwd, '@automataframework/build-3d', 'index')
    if (builder?.checkBuiltEnvironment3D && (!assets || builder.checkAssets3D)) {
      Object.assign(kinds, builder.sectorsKinds3D)
      if (sectors && content) problems.push(...builder.checkBuiltEnvironment3D(cwd, content))
      if (assets) problems.push(...builder.checkAssets3D(cwd, listedAssets))
    } else
      problems.push({
        file: 'automata.json',
        line: 1,
        message: assets ? 'This game has prepared assets.' : 'This game lists a sectors3D file.',
        fix: 'Add @automataframework/build-3d beside the game.',
      })
  }
  if (Array.isArray(content) && content.some((entry) => entry?.kind === 'appearance3D')) {
    type Author = {
      appearanceKinds3D: KindMap
      appearanceKindsFor3D?(directory: string): KindMap
      checkAuthored3D(cwd: string, content: Manifest['content']): Problem[]
    }
    const author = await beside<Author>(cwd, '@automataframework/characters-3d', 'author')
    if (author?.checkAuthored3D) {
      Object.assign(kinds, author.appearanceKindsFor3D?.(join(cwd, 'public')) ?? author.appearanceKinds3D)
      problems.push(...author.checkAuthored3D(cwd, content))
    }
  }
  async function read(path: string) {
    const text = await readFile(join(cwd, 'public', path), 'utf8')
    inspect(path, text)
    scenes.inspect(path, text)
    return coreText(path, text)
  }
  const host = createSimulationHost()
  const loaded = problems.length ? undefined : await loadGame(read, host, { kinds, extensions })
  if (loaded?.ok) problems.push(...scenes.problems(loaded.value))
  if (loaded && !loaded.ok && !problems.length) problems.push(...loaded.problems)
  const good = loaded?.ok && !problems.length ? loaded.value : undefined
  return {
    extensions,
    kinds: { ...coreKinds, ...kinds, ...kindsOf(extensions) },
    manifest: good?.manifest,
    loaded: good && contentSet(host),
    keys: scanFolder(cwd),
    problems: problems.map((found) => Object.assign({}, found, { file: 'public/' + found.file })),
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
    const text = readFileSync(join(cwd, 'public', entry.path), 'utf8')
    return { path: `public/${entry.path}`, kind: entry.kind, text, value: JSON.parse(text) as unknown }
  })

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: z.object({
    fix: z
      .boolean()
      .optional()
      .describe('Put back any skill that was changed or is missing, and record which traits need others.'),
    write: z
      .boolean()
      .optional()
      .describe('Save every content file in the newest format and the standard form, each with its uid.'),
  }),
  async run(input: { fix?: boolean | undefined; write?: boolean | undefined }, io: Io) {
    let gated = await gate(io.cwd)
    if (input.write && saveStandardForm(io.cwd, gated.kinds, io.say)) gated = await gate(io.cwd)
    const files = gated.manifest ? contentFiles(io.cwd, gated.manifest) : []
    const manifestText = gated.manifest ? readFileSync(join(io.cwd, 'public/automata.json'), 'utf8') : ''
    const words = playerWords(io.env)
    const problems = [
      ...gated.problems.map(words.schema),
      ...gated.keys.map(keyProblem),
      ...(gated.manifest ? formProblems(io.cwd, gated.kinds) : []),
      ...(gated.manifest ? layoutProblems(manifestText, gated.manifest.content) : []),
      ...(gated.manifest ? shapelessProblems(manifestText, gated.manifest, new Set(Object.keys(gated.kinds))) : []),
      ...(gated.manifest ? tagProblems(manifestText, gated.manifest) : []),
      ...(gated.manifest ? homeScreenProblems(io.cwd, manifestText) : []),
      ...files
        .filter((file) => file.kind === 'theme')
        .flatMap((file) => themeProblems(file.path, file.text, file.value)),
      ...(gated.manifest ? wordProblems(io.cwd, gated.manifest, files, gated.extensions) : []),
      ...(gated.manifest ? fileProblems(files, gated.manifest, gated.extensions) : []),
      ...hudProblems(files, gated.extensions),
      ...ruleProblems(files, gated.extensions, io.say),
      ...sectionProblems(files),
      ...playProblems(files),
      ...multiplayerProblems(files, io.say, words),
      ...startProblems(io.cwd),
      ...skillProblems(io.cwd, input.fix === true, undefined, io.say),
      ...(await gameProblems(io.cwd, {
        files,
        extensions: gated.extensions,
        content: gated.loaded,
        fix: input.fix === true,
        say: io.say,
      })),
    ]
    if (problems.length > 0) return fail(problems)
    io.say('All good. The game is ready to play.')
    return ok(null)
  },
}
