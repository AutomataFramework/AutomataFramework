import { usesDevelopment } from '../lib/development-commands.ts'
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'
import {
  type Command,
  type Game,
  type Play,
  type Problem,
  type Result,
  type SimulationHost,
  type State,
  type TestStateFile,
  contentValue,
  createSaves,
  createSimulationHost,
  gameTick,
  hashState,
  newState,
  replayPlay,
  serialize,
  step,
  testStateKind,
} from '@automataframework/core'
import { fail, ok } from '../lib/result.ts'

type Context = { game: Game<unknown>; host: SimulationHost; manifest: { id: string } }
const folder = 'tests/states'
const problem = (file: string, message: string): Problem => ({
  file,
  line: 1,
  message,
  fix: 'Check this test state, the file it names and the game version steps.',
})

function read(cwd: string, path: string): unknown {
  const file = join(cwd, path)
  if (!existsSync(file) || !realpathSync(file).startsWith(realpathSync(cwd) + sep))
    throw Error('Cannot open ' + path + ' in this game.')
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw Error('Cannot read ' + path + ' as JSON.')
  }
}

function source(cwd: string, kind: 'plays' | 'saves', name: string) {
  return read(cwd, name.endsWith('.json') ? name : kind + '/' + name + '.json')
}

export function stateUsesDevelopment(cwd: string, id: string) {
  try {
    const { from } = contentValue(testStateKind, read(cwd, folder + '/' + id + '.json')) as TestStateFile
    if ('play' in from) return usesDevelopment(source(cwd, 'plays', from.play) as Play)
    return 'start' in from && from.commands?.some(({ command }) => command.name.startsWith('develop.'))
  } catch {
    return false
  } // openTestState reports the file problem.
}

function savedState(
  cwd: string,
  { save, version }: { save: string; version: number },
  { host, game, manifest }: Context,
) {
  const saved = source(cwd, 'saves', save) as { version?: number }
  if ((saved.version ?? 1) !== version) throw Error('Expected ' + save + ' to be from game version ' + version + '.')
  const store = { get: () => JSON.stringify(saved), set() {}, remove() {} }
  const result = createSaves(store, manifest.id, () => 0, game.version, host).read('1', host)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

function opened(cwd: string, from: TestStateFile['from'], context: Context) {
  const { game, host } = context
  if ('save' in from) return savedState(cwd, from, context)
  if ('play' in from) {
    const play = source(cwd, 'plays', from.play) as Play
    if (play.game && play.game !== context.manifest.id) throw Error('This play belongs to another game.')
    let left = from.tick
    const runs: Play['runs'] = []
    for (const [count, inputs] of play.runs) {
      if (!left) break
      const take = Math.min(count, left)
      runs.push([take, inputs])
      left -= take
    }
    const edits = play.edits?.filter((edit) => edit.tick <= from.tick) ?? []
    const result = replayPlay(game, { ...play, runs, edits }, host)
    if (!result.hash || left || gameTick(result.state) + (result.state.pace?.frozenTicks ?? 0) !== from.tick)
      throw Error('The play cannot reach tick ' + from.tick + '.')
    return result.state
  }
  let current = newState(game, from.start, host)
  const byTick = new Map<number, Command[]>()
  let last = -1
  for (const { tick, command } of from.commands ?? []) {
    const list = byTick.get(tick) ?? []
    list.push(command)
    byTick.set(tick, list)
    last = Math.max(tick, last)
  }
  for (let tick = 0; tick <= last; tick++) {
    if (current.outcome) throw Error('The game ended before the last command.')
    const commands = byTick.get(tick)
    current = step(game, current, commands ? [{ down: [], sticks: {}, commands }] : [])
  }
  return current
}

function compare(current: State<unknown>, expected: TestStateFile['expect']) {
  if (!expected) return
  const saved = serialize(current) as {
    game?: { phase?: string; scene?: string }
    shared?: { gameDirector?: { stack: string[] } }
    scenes?: { scene: string }[]
  }
  const actual = {
    phase: saved.shared?.gameDirector?.stack[0] ?? saved.game?.phase,
    scene: saved.scenes?.at(-1)?.scene ?? saved.game?.scene,
    hash: hashState(current),
  }
  for (const key of ['hash', 'phase', 'scene'] as const) {
    if (expected[key] !== undefined && actual[key] !== expected[key])
      throw Error('Expected ' + key + ' "' + expected[key] + '", found "' + String(actual[key]) + '".')
  }
}

export function openTestState(cwd: string, id: string, context: Context): Result<State<unknown>> {
  const file = folder + '/' + id + '.json'
  try {
    const state = contentValue(testStateKind, read(cwd, file)) as TestStateFile
    if (state.id !== id) throw Error('The id must match the file name.')
    const current = opened(cwd, state.from, context)
    compare(current, state.expect)
    return ok(current)
  } catch (error) {
    return fail([problem(file, error instanceof Error ? error.message : String(error))])
  }
}

export function testStateProblems(
  cwd: string,
  game: Game<unknown> | undefined,
  plan: SimulationHost['plan'],
  gameId: string,
): Problem[] {
  const directory = join(cwd, folder)
  if (!existsSync(directory)) return []
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .toSorted()
    .flatMap((name) => {
      const file = folder + '/' + name
      try {
        const state = contentValue(testStateKind, read(cwd, file))
        if (name !== state.id + '.json') throw Error('The id must match the file name.')
        if (!('save' in state.from)) return []
        if (!game) throw Error('Load the game before checking this save.')
        using host = createSimulationHost('test state')
        if (plan) host.plan = plan
        compare(
          savedState(cwd, state.from, { host, game, manifest: { id: gameId } }),
          state.expect as TestStateFile['expect'],
        )
        return []
      } catch (error) {
        return [problem(file, error instanceof Error ? error.message : String(error))]
      }
    })
}
