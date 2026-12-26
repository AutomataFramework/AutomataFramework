import { openTestState, stateUsesDevelopment } from '../check-game/test-states.ts'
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
  type Inputs,
  ticksPerSecond,
  type Result,
  hashState,
  loadGame,
  newState,
  serialize,
  step,
} from '@automataframework/core'
import { z } from 'zod'
import { importFresh } from '../lib/fresh-import.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'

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
    if (!reader?.loadFigures3D || !reader.giveFigures3D)
      return problem(
        'public/automata.json',
        'This game lists a figure3D file.',
        'Add @automataframework/3d beside the game.',
      )
    const figures = await reader.loadFigures3D(manifest, (path) => readFile(join(cwd, 'public', path)))
    if (!figures.ok) return fail(figures.problems.map((found) => ({ ...found, file: 'public/' + found.file })))
    reader.giveFigures3D(figures.value, host)
  } else reader?.giveFigures3D?.(new Map(), host)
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

const playerInput = z.object({
  down: z.array(z.string()).default([]),
  sticks: z.record(z.string(), z.tuple([z.number(), z.number()])).default({}),
})
const runsSchema = z.array(
  z.tuple([z.number().int().positive(), z.union([playerInput.transform((one) => [one]), z.array(playerInput)])]),
)
export type Runs = [ticks: number, inputs: Inputs][]

/**
 * Inputs as runs of ticks: `[[30, { "down": ["right"] }], [10, {}]]` holds right for 30 ticks, then nothing for 10.
 * A run may list one input per player. `text` is that JSON, or the name of a file in the game's folder that holds it.
 */
export function readRuns(cwd: string, text: string | undefined, players: number): Result<Runs> {
  if (text === undefined) return ok([])
  const fromFile = !text.trim().startsWith('[')
  let json: unknown
  try {
    json = JSON.parse(fromFile ? readFileSync(join(cwd, text), 'utf8') : text)
  } catch {
    return problem(
      fromFile ? text : '',
      fromFile ? `I could not read the inputs in ${text}.` : 'The inputs are not plain JSON.',
      'Write them like [[30, { "down": ["right"] }], [10, {}]].',
    )
  }
  const runs = runsSchema.safeParse(json)
  if (!runs.success)
    return problem(
      fromFile ? text : '',
      'The inputs are not in the right shape.',
      'Write them like [[30, { "down": ["right"] }], [10, {}]].',
    )
  const none = { down: [], sticks: {} }
  return ok(
    runs.data.map(([ticks, inputs]) => [ticks, Array.from({ length: players }, (_, player) => inputs[player] ?? none)]),
  )
}

export const startInput = {
  seed: z.coerce.number().int().default(1).describe('The seed the game starts from.'),
  players: z.coerce.number().int().min(1).max(8).default(1).describe('How many players.'),
}

export const play = {
  summary: 'Play the game with no screen: give it inputs and a number of ticks, and see where it ends.',
  input: z.object({
    ticks: z.coerce.number().int().min(1).max(1_000_000).optional().describe('How many ticks to play. 60 is a second.'),
    inputs: z.string().optional().describe('The inputs as JSON runs of ticks, or a file in the game holding them.'),
    state: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]*$/)
      .optional()
      .describe('Open tests/states/<id>.json before playing additional ticks.'),
    ...startInput,
  }),
  async run(
    input: {
      state?: string | undefined
      ticks?: number | undefined
      inputs?: string | undefined
      seed: number
      players: number
    },
    io: Io,
  ) {
    const code = await loadCode(io.cwd, input.state && stateUsesDevelopment(io.cwd, input.state) ? io.say : undefined)
    if (!code.ok) return code
    using host = code.value.host
    const opened = input.state ? openTestState(io.cwd, input.state, code.value) : undefined
    if (opened && !opened.ok) return opened
    let state = opened?.value ?? newState(code.value.game, { players: input.players, seed: input.seed }, host)
    const players = state.places ?? state.players.length
    const runs = readRuns(io.cwd, input.inputs, players)
    if (!runs.ok) return runs
    const ticks =
      input.ticks ?? (runs.value.reduce((sum, [count]) => sum + count, 0) || (input.state ? 0 : ticksPerSecond))
    const idle: Inputs = Array.from({ length: players }, () => ({ down: [], sticks: {} }))
    const each = runs.value.flatMap(([count, inputs]) => Array.from({ length: count }, () => inputs))
    for (let tick = 0; tick < ticks && state.outcome === null; tick += 1)
      state = step(code.value.game, state, each[tick] ?? idle)
    const ended =
      state.outcome === null
        ? `It is still going at tick ${state.tick}.`
        : `It ended in a ${state.outcome} at tick ${state.tick}.`
    io.say(ended)
    io.say(JSON.stringify(state.game))
    return ok({ tick: state.tick, outcome: state.outcome, hash: hashState(state), state: serialize(state) })
  },
}
