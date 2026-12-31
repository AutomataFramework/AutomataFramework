import { readerFor } from '../check-models/read-model.ts'
import { coreText } from '../check-models/models.ts'
import { existsSync } from 'node:fs'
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
export type Loaded = Content & { host: SimulationHost; game: Game<unknown> }

const problem = (file: string, message: string, fix: string): Result<never> => fail([{ file, line: 1, message, fix }])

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
  const file = join(cwd, 'src', 'game.ts')
  const fix = 'Put the game in src/game.ts, as `export const game = { init, update, draw }`.'
  if (!existsSync(file)) return problem('src/game.ts', 'The game code is not there.', fix)
  let code: { game?: Game<unknown> | GameDefinition<unknown> }
  try {
    code = await importFresh<{ game?: Game<unknown> | GameDefinition<unknown> }>(file)
  } catch (error) {
    const why = (error instanceof Error ? error.message : String(error)).split('\n')[0]
    return problem('src/game.ts', `The game code stopped before it could start: ${why}`, 'Fix that, then try again.')
  }
  if (code.game && !('init' in code.game) && (code.game.start || code.game.shared || code.game.systems)) {
    const engine = engineFor(code.game)
    if (reportDevelopment && !code.game.modules?.some((item) => item.name === 'develop')) {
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
    return ok({ ...files.value, host, game: gameFromPlan(code.game, plan) })
  }
  if (
    !code.game ||
    !('init' in code.game) ||
    typeof code.game.update !== 'function' ||
    typeof code.game.init !== 'function'
  )
    return problem('src/game.ts', 'It does not share a game with `init` and `update`.', fix)
  return ok({ ...loaded.value, host, game: code.game })
}
