import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join, posix, sep } from 'node:path'
import type { Play, Problem, Start, TestStateFile } from '@automataframework/core'
import { hashState, newState, replayPlay, step, testStateSchema } from '@automataframework/core'
import { z } from 'zod'
import { openTestState, stateUsesDevelopment } from '../check-game-state/test-states.ts'
import { loadCode } from '../game-runner/load.ts'
import { readRuns } from '../game-runner/runs.ts'
import type { GameWindow, Replay, SizeName } from '../game-browser/open.ts'
import { commandRuns, through, openGame, sizes } from '../game-browser/open.ts'
import { captureStations, playSource, stateName } from '../game-browser/stations.ts'
import { reach } from '../game-browser/enter.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import { problem } from '../game-browser/problems.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'
import { savePipelines } from './pipelines.ts'

export const notBuilt = fail([
  { file: 'dist', line: 1, message: 'The game is not built yet.', fix: 'Run npm run build, then try again.' },
])

export const source = {
  state: stateName.describe('Open a test state by name.'),
  play: playSource.describe('Replay a play by name or relative JSON path.'),
  route: z.string().optional().describe('Open this path in the built game.'),
}
const profile = z.enum(Object.keys(sizes) as SizeName[])
const input = z.object({
  ...source,
  stations: z.string().optional().describe('Capture stations from auto, a JSON list or a file.'),
  pipelines: z.boolean().optional().describe('Save the pipelines in public/config/pipelines.json.'),
  tick: z.coerce.number().int().min(0).max(36_000).default(0).describe('Wait for this tick.'),
  size: profile.default('phone').describe('The screen to look at it on.'),
  sizes: z.string().optional().describe('A comma-separated list of screens, or all for phone, tablet and computer.'),
  file: z.string().endsWith('.png').optional().describe('Where to save a single picture.'),
  output: z.string().optional().describe('Output folder (default shots) or single PNG file.'),
  inputs: z.string().optional().describe('Runs of inputs as JSON or a file.'),
  seed: z.coerce.number().int().min(1).max(0x7fffffff).optional().describe('The starting seed.'),
})
type Shot = z.infer<typeof input>

function read(cwd: string, path: string) {
  const file = realpathSync(join(cwd, path))
  if (!file.startsWith(realpathSync(cwd) + sep)) throw Error('Use a file inside the game.')
  return JSON.parse(readFileSync(file, 'utf8'))
}

export async function prepare(io: Io, options: Partial<Shot>, stationTick?: number) {
  const { cwd } = io
  const { state, play, inputs, seed = 1 } = options
  if ([state, play, inputs].filter((value) => value !== undefined).length > 1)
    return fail([problem('Choose one of --state, --play or --inputs.')])
  if (!state && !play && inputs === undefined) return ok<Replay | undefined>(undefined)
  try {
    const from = state && (testStateSchema.parse(read(cwd, `tests/states/${state}.json`)) as TestStateFile).from
    if (from && 'save' in from)
      return fail([problem('A save needs the save screen. Use a play or start state instead.')])
    const code = await loadCode(cwd, state && stateUsesDevelopment(cwd, state) ? io.say : undefined)
    if (!code.ok) return code
    using host = code.value.host
    const { game } = code.value
    const target = stationTick ?? (options.tick || Infinity)
    function simulate(start: Start, sourceRuns: Play['runs']) {
      const runs = through(sourceRuns, target)
      let current = newState(game, start, host)
      for (const [count, values] of runs)
        for (let index = 0; index < count && !current.outcome; index++) current = step(game, current, values)
      return ok({ seed: start.seed, tick: current.tick, runs, hash: hashState(current) })
    }
    const recording = (id: string): Play => read(cwd, id.endsWith('.json') ? id : `plays/${id}.json`)
    function replay(kept: Play, sourceRuns = kept.runs) {
      const runs = through(sourceRuns, target)
      const result = replayPlay(game, { ...kept, runs }, host)
      return ok({ seed: kept.seed, tick: result.state.tick, runs, hash: result.hash })
    }
    if (state && from) {
      const opened = openTestState(cwd, state, code.value)
      if (!opened.ok) return opened
      const { tick, seed: initial } = opened.value
      const retime = stationTick !== undefined && stationTick !== tick
      let runs: Play['runs']
      if ('play' in from) {
        const kept = recording(from.play)
        runs = through(kept.runs, from.tick)
        if (retime) return replay(kept, runs)
      } else {
        runs = commandRuns(from, tick)
        if (retime) return simulate(from.start, runs)
      }
      return ok({ seed: initial, tick, runs, hash: hashState(opened.value) })
    }
    if (play) return replay(recording(play))
    const parsed = readRuns(cwd, inputs, 1)
    if (!parsed.ok) return parsed
    return simulate({ seed, players: 1 }, parsed.value)
  } catch {
    return fail([problem(`Could not read ${state ?? play ?? 'the inputs'}. Check the file and the game version.`)])
  }
}

export const shot = {
  summary: 'Open the built game in a browser and save a picture of it.',
  input,
  async run(options: Shot, io: Io) {
    if (!existsSync(join(io.cwd, 'dist', options.route ? '' : 'index.html'))) return notBuilt
    const list = options.sizes === 'all' ? 'phone,tablet,computer' : (options.sizes ?? options.size)
    const selected = profile.array().safeParse([...new Set(list.split(','))])
    if (!selected.success) return fail([problem('Choose sizes from ' + Object.keys(sizes).join(', ') + '.')])
    if (options.stations !== undefined) {
      const readList = (cwd: string, text: string) => (text.trim().startsWith('[') ? JSON.parse(text) : read(cwd, text))
      return captureStations(io, options.stations, selected.data, options, readList, prepare)
    }
    const single = options.file ?? (options.output?.endsWith('.png') ? options.output : undefined)
    if (single && selected.data.length > 1) return fail([problem('Use --output with a folder for multiple sizes.')])
    const prepared = await prepare(io, options)
    if (!prepared.ok) return prepared
    const replay = prepared.value
    const tick = replay?.tick ?? options.tick
    const problems: Problem[] = []
    const files: string[] = []
    let pipelines: string | undefined
    // oxlint-disable no-await-in-loop -- keep only one browser and pipeline writer open at once
    for (const size of selected.data) {
      const opened = await openGame(io.cwd, io.env, io.say, {
        size,
        route: options.route,
        seed: replay?.seed ?? options.seed,
      })
      try {
        problems.push(...(await reach(opened, replay, tick || 1)))
        const file = single ?? posix.join(options.output ?? 'shots', `${size}-${tick}.png`)
        await nodeFolder(io.cwd).writeWhole(file, await opened.page.screenshot())
        files.push(file)
        io.say(`Saved a picture of the game on a ${size} as ${file}.`)
        await opened.readCard()
        problems.push(...opened.errors())
        if (!options.pipelines || problems.length) continue
        const entries = await opened.page.evaluate(() => (window as unknown as GameWindow)['__automata'].pipelines?.())
        const saved = savePipelines(io.cwd, entries)
        if (!saved.ok) problems.push(...saved.problems)
        else {
          pipelines = saved.value
          io.say(`Saved the pipelines in public/${pipelines}.`)
        }
      } catch (error) {
        problems.push(problem(error instanceof Error ? error.message : String(error)))
      } finally {
        await opened.close()
      }
    }
    return problems.length ? fail(problems) : ok({ file: files[0], files, pipelines })
  },
}
