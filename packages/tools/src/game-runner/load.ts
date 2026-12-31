import { readerFor } from '../check-models/read-model.ts'
import { coreText } from '../check-models/models.ts'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type Content,
  createSimulationHost,
  type SimulationHost,
  type Game,
  type GameDefinition,
  engineFor,
  developModule,
  gameFromPlan,
  contentSet,
  type Result,
  loadGame,
} from '@automataframework/core'
import { importFresh } from '../lib/fresh-import.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'

export { problem }

type Exported = Game<unknown> | GameDefinition<unknown>
type GameModule = {
  game?: Exported | Promise<Exported>
  createGame?(): Exported | Promise<Exported>
}

export type Loaded = Content & { host: SimulationHost; game: Game<unknown>; probe?: unknown }

const problem = (file: string, message: string, fix: string, line = 1): Result<never> =>
  fail([{ file, line, message, fix }])

function probeImportLine(source: string) {
  if (!source.includes('playtest')) return
  const tokens = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|[\w$]+|\S/g
  let previous = ''
  let before = ''
  for (const match of source.matchAll(tokens)) {
    const token = match[0]
    if (token.startsWith('//') || token.startsWith('/*')) continue
    if (
      /^['"`]\.\/playtest(?:\.[jt]s)?(?:[?#].*)?['"`]$/.test(token) &&
      (previous === 'from' ||
        previous === 'import' ||
        (previous === '(' && (before === 'import' || before === 'require')))
    )
      return source.slice(0, match.index).split('\n').length
    before = previous
    previous = token
  }
}

const gameFix = 'In src/game.ts, use `export const game = ...` or `export async function createGame() { ... }`.'

async function readCode(cwd: string): Promise<Result<{ game: Exported; probe?: unknown }>> {
  let file = 'src/game.ts'
  try {
    for (file of ['src/main.ts', 'src/game.ts']) {
      const path = join(cwd, file)
      if (!existsSync(path)) continue
      const line = probeImportLine(readFileSync(path, 'utf8'))
      if (line)
        return problem(
          file,
          'Importing src/playtest.ts would ship the probe in the game bundle.',
          'Do not import it from src/main.ts or src/game.ts. The runner loads it for you.',
          line,
        )
    }
    file = 'src/game.ts'
    const path = join(cwd, file)
    if (!existsSync(path)) return problem(file, 'The game code is not there.', gameFix)
    const code = await importFresh<GameModule>(path)
    const exported = await (code.game ?? (typeof code.createGame === 'function' ? code.createGame() : undefined))
    if (
      !exported ||
      typeof exported !== 'object' ||
      ('init' in exported
        ? typeof exported.init !== 'function' || typeof exported.update !== 'function'
        : !(exported.start || exported.shared || exported.systems))
    )
      return problem(file, 'It does not share a game with `init` and `update`.', gameFix)
    file = 'src/playtest.ts'
    const probePath = join(cwd, file)
    if (!existsSync(probePath)) return ok({ game: exported })
    const module = await importFresh<{ probe?: unknown; default?: unknown }>(probePath)
    return ok({ game: exported, probe: module.probe ?? module.default })
  } catch (error) {
    const why = (error instanceof Error ? error.message : String(error)).split(/\r?\n/)[0]
    const what = file === 'src/playtest.ts' ? 'The playtest probe' : 'The game code'
    return problem(file, `${what} stopped before it could start: ${why}`, 'Fix that, then try again.')
  }
}

/** The game's content files, then its code from `src/game.ts`, which runs in plain Node with no screen. */
export async function loadCode(cwd: string, reportDevelopment?: Io['say']): Promise<Result<Loaded>> {
  const read = async (path: string) => coreText(path, await readFile(join(cwd, 'public', path), 'utf8'))
  const host = createSimulationHost('played game')
  const loaded = await loadGame(read, host)
  if (!loaded.ok) return fail(loaded.problems.map((found) => ({ ...found, file: `public/${found.file}` })))
  const reader = await readerFor(cwd)
  const { manifest } = loaded.value
  if (manifest.content.some((entry) => entry.kind === 'figure3D')) {
    if (!reader?.loadFigures || !reader.giveFigures)
      return problem(
        'public/automata.json',
        'This game lists a figure3D file.',
        'Add @automataframework/3d beside the game.',
      )
    const figures = await reader.loadFigures(manifest, (path) => readFile(join(cwd, 'public', path)))
    if (!figures.ok) return fail(figures.problems.map((found) => ({ ...found, file: 'public/' + found.file })))
    reader.giveFigures(figures.value, host)
  } else reader?.giveFigures?.(new Map(), host)
  const code = await readCode(cwd)
  if (!code.ok) return code
  const { game, probe } = code.value
  if (!('init' in game)) {
    const engine = engineFor(game)
    if (reportDevelopment && !game.modules?.some((item) => item.name === 'develop')) {
      engine.add(developModule())
      reportDevelopment('Added developModule() for the recorded development commands.')
    }
    const { plan } = await engine.build({
      content: contentSet(host),
      read: (path) => readFile(join(cwd, 'public', path)),
    })
    const files = plan.kinds.size ? await loadGame(read, host, { kinds: Object.fromEntries(plan.kinds) }) : loaded
    if (!files.ok) return fail(files.problems.map((found) => ({ ...found, file: 'public/' + found.file })))
    host.plan = plan
    return ok({ ...files.value, host, probe, game: gameFromPlan(game, plan) })
  }
  return ok({ ...loaded.value, host, probe, game })
}
