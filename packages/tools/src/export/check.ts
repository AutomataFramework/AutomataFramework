import { assetSettings } from '../lib/asset-settings.ts'
import { exportKind } from '../lib/export-settings.ts'
import { configuration, figureFiles } from '../extensions/configuration.ts'
import { checkExtensions } from '../extension-checks/check.ts'
import { extensionKind } from '../extensions/manifest.ts'
import type { BakeRequest } from '../check-models/bake.ts'
import { gameOf } from '../check-game-state/code.ts'
import { scenesFor, coreText } from '../check-models/models.ts'
import type { KindMap } from '../check-models/read-model.ts'
import { beside } from '../lib/beside.ts'
import { extensionsFor } from '../check-content/packages/extensions.ts'
import { readFile } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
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
  shaderKind,
} from '@automataframework/core'
import { shellKindsFor } from '../check-models/packages/shell.ts'
import { type KeyHit, scanFolder } from '../check-content/find-keys.ts'
export type Gate = {
  extensions: Extension[]
  problems: Problem[]
  keys: KeyHit[]
  manifest: Manifest | undefined
  checked?: Manifest | undefined
  loaded: ContentSet | undefined
  /** Every kind of file that the game may list, besides its own. */
  kinds: KindMap
}
/**
 * What stops a game going on a link: a mistake in its files, or a file that looks like it holds a key.
 * @param cwd - Game project directory.
 * @param request - Requested asset bake.
 * @param configured - Previously loaded project configuration.
 */
export async function gate(
  cwd: string,
  request?: BakeRequest,
  configured?: Awaited<ReturnType<typeof configuration>>,
): Promise<Gate> {
  const config = configured ?? (await configuration(cwd))
  const checkedExtensions = await checkExtensions(cwd, config.on, config.tools)
  const { extensions, problems, inspect, content, listedAssets } = await extensionsFor(cwd)
  const game =
    Array.isArray(content) && content.some((row) => row?.kind === 'shader' || row?.kind === 'scene2D')
      ? await gameOf(cwd)
      : undefined
  const modules = game && 'modules' in game ? (game.modules ?? []) : []
  const components = { ...checkedExtensions.components2D }
  for (const module of modules) Object.assign(components, module.offers?.components2D)
  const names = [...extensions, ...modules].flatMap((item) => item.offers?.shaders ?? [])
  const scenes = await scenesFor(cwd, request)
  const kinds = {
    ...Object.fromEntries(checkedExtensions.kinds.map((item) => [item.name, item])),
    extension: extensionKind,
    export: exportKind,
    assetSettings,
    ...(await shellKindsFor(cwd, extensions, components)),
    ...scenes.kinds,
    shader: shaderKind(names),
  }
  for (const module of config.modules)
    for (const kind of module.kinds ?? []) Object.assign(kinds, { [kind.name]: kind })
  const sectors = Array.isArray(content) && content.some((entry) => entry?.kind === 'sectors3D')
  const assets = ['models', 'textures', 'sounds'].some((kind) => {
    const root = join(cwd, 'public', kind)
    return existsSync(root) && readdirSync(root).some((name) => !listedAssets.has(kind + '/' + name))
  })
  type Builder = {
    checkAssets(cwd: string, listed: Set<string>): Problem[]
    sectorsKinds: KindMap
    checkBuiltEnvironment(cwd: string, content: Manifest['content']): Problem[]
  }
  const builder = await beside<Builder>(cwd, '@automataframework/world-builder', 'index')
  Object.assign(kinds, builder?.sectorsKinds)
  if (sectors || assets) {
    if (builder?.checkBuiltEnvironment && (!assets || builder.checkAssets)) {
      if (sectors && content) problems.push(...builder.checkBuiltEnvironment(cwd, content))
      if (assets) problems.push(...builder.checkAssets(cwd, listedAssets))
    } else
      problems.push({
        file: 'automata.json',
        line: 1,
        message: assets ? 'This game has prepared assets.' : 'This game lists a sectors3D file.',
        fix: 'Add @automataframework/world-builder beside the game.',
      })
  }
  type FigureFiles = ReturnType<typeof figureFiles>
  type Author = {
    appearanceKinds: KindMap
    appearanceKindsFor?(project: FigureFiles['project'], content: Manifest['content']): Promise<KindMap>
    checkTemplates?(files: FigureFiles, content: Manifest['content']): Promise<Problem[]>
    checkAuthored(files: FigureFiles, content: Manifest['content']): Promise<Problem[]>
  }
  const author = await beside<Author>(cwd, '@automataframework/characters', 'author')
  Object.assign(kinds, author?.appearanceKinds)
  if (
    author?.checkAuthored &&
    Array.isArray(content) &&
    content.some((entry) => ['baseFigureTemplate3D', 'appearance3D', 'outfit3D', 'hair3D'].includes(entry?.kind))
  ) {
    const files = figureFiles(cwd)
    if (author.appearanceKindsFor) Object.assign(kinds, await author.appearanceKindsFor(files.project, content))
    if (author.checkTemplates) problems.push(...(await author.checkTemplates(files, content)))
    problems.push(...(await author.checkAuthored(files, content)))
  }
  async function read(path: string) {
    const text = await readFile(join(cwd, 'public', path), 'utf8')
    inspect(path, text)
    scenes.inspect(path, text)
    return coreText(path, text)
  }
  const host = createSimulationHost()
  let checked: Manifest | undefined
  const loaded = problems.length
    ? undefined
    : await loadGame(read, host, {
        kinds,
        extensions,
        inspect(validated) {
          checked = validated.manifest
        },
      })
  if (loaded?.ok) problems.push(...scenes.problems(loaded.value))
  if (loaded && !loaded.ok && !problems.length) problems.push(...loaded.problems)
  const good = loaded?.ok && !problems.length ? loaded.value : undefined
  return {
    extensions,
    kinds: { ...coreKinds, ...kinds, ...kindsOf(extensions) },
    manifest: good?.manifest,
    checked,
    loaded: good && contentSet(host),
    keys: scanFolder(cwd),
    problems: [
      ...checkedExtensions.problems,
      ...problems.map((found) => Object.assign({}, found, { file: 'public/' + found.file })),
    ],
  }
}

export const keyProblem = (hit: KeyHit): Problem => ({
  file: hit.file,
  line: hit.line,
  message: `This looks like ${hit.kind}.`,
  fix: 'Take it out of the file and keep it somewhere private.',
})

export const describe = (gated: Gate): string[] =>
  [...gated.problems, ...gated.keys.map(keyProblem)].map(
    (problem) => `${problem.file}, line ${problem.line}: ${problem.message} ${problem.fix}`,
  )
