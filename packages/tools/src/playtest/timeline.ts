import * as core from '@automataframework/core'
import { loadCode } from '../game-runner/load.ts'
import { type Frame, type Incident, drainBeats, observe } from './observe.ts'
import { type PlaytestProbe, type PlaytestSnapshot, readProbe } from './probe.ts'

export { drainBeats }
export type PersonaName = 'timid' | 'greedy' | 'novice' | 'passive' | `hold:${string}` | `mash:${string}`
export type Lookahead = (inputs: readonly core.Inputs[]) => Frame[]
export type PolicyView<GameState = unknown> = PlaytestSnapshot<GameState> & {
  lookahead: Lookahead
  previous?: Frame
  history(): Pick<Timeline, 'round' | 'frames'>
}
export type Policy<GameState = unknown> = (view: PolicyView<GameState>) => core.Inputs
export type Lab<GameState = unknown> = Disposable & {
  game: core.Game<GameState>
  scoutGame: core.Game<GameState>
  main: core.SimulationHost
  scout: core.SimulationHost
  probe: PlaytestProbe<GameState>
  about: Pick<core.Play, 'game' | 'build'>
}
export type Fork<GameState = unknown> = {
  state: core.State<GameState>
  incidents: Incident[]
  step(inputs: core.Inputs): Frame
}
export type Timeline = {
  start: core.Start
  about: Lab['about']
  round: core.Round
  frames: Frame[]
  incidents: Incident[]
  hashes: string[]
  hazards: Set<number>
}

function labOf<GameState>(parts: Omit<Lab<GameState>, typeof Symbol.dispose>): Lab<GameState> {
  return {
    ...parts,
    [Symbol.dispose]() {
      try {
        parts.scout.destroy()
      } finally {
        parts.main.destroy()
      }
    },
  }
}

export function createLab<GameState>(source: core.Playable<GameState>, probe: PlaytestProbe<GameState> = {}) {
  const game = source.init ? source : core.gameFromPlan(source)
  return labOf({
    main: core.createSimulationHost(),
    scout: core.createSimulationHost(),
    game,
    scoutGame: game,
    probe,
    about: { game: '', build: '' },
  })
}

export async function openLab(cwd: string, development?: (line: string) => void) {
  async function load() {
    const result = await loadCode(cwd, development)
    if (!result.ok) throw Error(result.problems.map((problem) => problem.message).join('\n'))
    return result.value
  }
  const main = await load()
  try {
    const probe = readProbe(main.probe)
    const about = { game: main.manifest.id, build: core.contentSet(main.host).hash }
    const scout = await load()
    return labOf({ main: main.host, scout: scout.host, game: main.game, scoutGame: scout.game, probe, about })
  } catch (error) {
    main.host.destroy()
    throw error
  }
}

export function forkAt<GameState>(
  lab: Lab<GameState>,
  timeline: Pick<Timeline, 'round' | 'frames'>,
  tick: number,
): Fork<GameState> {
  const { scout, scoutGame, probe } = lab
  const state = core.seekRound(scoutGame, timeline.round, tick, scout)
  drainBeats(scout)
  let previous = timeline.frames[state.tick - timeline.round.first - 1]
  return {
    state,
    incidents: [],
    step(inputs) {
      const before = structuredClone(core.serialize(this.state))
      this.state = core.step(scoutGame, this.state, inputs)
      const observed = observe(scout, probe, before, core.serialize(this.state), inputs, previous)
      this.incidents = observed.incidents
      previous = observed.frame
      return previous
    },
  }
}

export function runTimeline<GameState>(
  lab: Lab<GameState>,
  options: core.Start & { ticks: number; initial?: core.Round },
  policy: (view: PolicyView<GameState>, history: PolicyView<GameState>['history']) => core.Inputs = () => [],
): Timeline {
  const { main, game, about, probe } = lab
  const { ticks, initial, ...start } = options
  let state = initial ? core.seekRound(game, initial, initial.first, main) : core.newState(game, start, main)
  drainBeats(main)
  const hazards = new Set<number>()
  core.newState(lab.scoutGame, start, lab.scout)
  const round = core.recordRound(state, { every: core.ticksPerSecond, most: ticks })
  const frames: Frame[] = []
  const incidents: Incident[] = []
  const hashes = [core.hashState(state)]
  const history = () => ({ round: round.finish(state), frames })
  const lookahead: Lookahead = (inputs) => {
    const fork = forkAt(lab, history(), state.tick)
    const future: Frame[] = []
    for (const input of inputs) {
      if (fork.state.outcome) break
      future.push(fork.step(input))
    }
    return future
  }
  while (frames.length < ticks && !state.outcome) {
    const before = structuredClone(core.serialize(state))
    const previous = frames.at(-1)
    const inputs = structuredClone(policy({ ...before, history, lookahead, ...(previous && { previous }) }, history))
    round.note(inputs)
    state = core.step(game, state, inputs)
    round.stepped(state, core.takeCheckpoint(core.simulationOf(main)))
    const after = core.serialize(state)
    const observed = observe(main, probe, before, after, inputs, previous)
    if (observed.frame.place && probe.hazards?.(after).length) hazards.add(state.tick)
    frames.push(observed.frame)
    incidents.push(...observed.incidents)
    hashes.push(core.hashState(state))
  }
  return { start, about, round: round.finish(state), frames, incidents, hashes, hazards }
}

export function playOf(timeline: Timeline, tick = timeline.round.last): core.Play {
  const { start, about, hashes, round } = timeline
  const hash = hashes[tick - round.first]
  if (!hash) throw Error('Choose a recorded tick.')
  const runs: core.Play['runs'] = []
  let remaining = tick - round.first
  for (const part of round.parts) {
    for (const [count, inputs] of part.runs) {
      if (!remaining) break
      runs.push([Math.min(remaining, count), structuredClone(inputs)])
      remaining -= Math.min(remaining, count)
    }
    if (!remaining) break
  }
  return { format: 1, id: `play-${start.seed}`, ...start, ...about, runs, end: { tick, hash } }
}
