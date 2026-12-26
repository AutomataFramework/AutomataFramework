import { gameTick } from '@automataframework/core'
import {
  type Simulation,
  hudEvent,
  setFlag,
  type RuleEvent,
  type RuleManager,
  type RuleMemory,
  type Ticking,
  type Vector2D,
} from '@automataframework/core'
import { z } from 'zod'
import { fileIssues } from '../lib/file-issues.ts'
import { type Blockers, type PathMap } from '../paths/map.ts'
import { type Walk, atPlace2D, currentPlace, createWalk, requestRoute, followRoute2D } from '../paths/walk.ts'
import { spokenTicks, talkLogMost, talkHolds, type Talks, type Talker, type Who } from '../talk/talk.ts'
import {
  actions,
  frameworkStepParams,
  leaves,
  reservedStepPrefixes,
  sequenceKind,
  type Leaf,
  type SequenceFile,
} from './sequence-actions-schema.ts'
import { cameraStepProblem } from './steps.ts'

export type StepData = Record<string, number | boolean | string>
export type SequenceRun = { file: string; player?: number; at: number; own: StepData[] }
export type Sequences = { runs: SequenceRun[] }
export const createSequences = (): Sequences => ({ runs: [] })
export type StepEvent<Subject = undefined> = Who<Subject> & { tick: number; memory: RuleMemory }
type Params = Record<string, unknown>
export type StepRun<Subject> = (event: StepEvent<Subject>, params: Params, own: StepData) => 'running' | 'done'
type Finish<Subject> = (event: StepEvent<Subject>, params: Params, own: StepData) => void
type Reader<Subject> = (player?: number) => { memory: RuleMemory; subject?: Subject }
export type Walker = { map: PathMap; blockers: Blockers; walk: Walk; position2D: Vector2D; speed: number }
const holds = (run: SequenceRun, player?: number) => run.player === undefined || run.player === player
export function sequenceHolds(sequences: Sequences, player: number) {
  return sequences.runs.some((run) => holds(run, player))
}
function move(actor: Walker, to: string, skip: boolean) {
  const { map, blockers, walk, position2D, speed } = actor
  const goal = map.places.get(to)
  if (goal === undefined) throw new Error(`There is no place named "${to}".`)
  if (skip) {
    Object.assign(position2D, map.positions2D[goal])
    Object.assign(walk, createWalk())
    return true
  }
  if (walk.goal !== goal) {
    const from =
      walk.goal >= 0 ? currentPlace(walk) : map.positions2D.findIndex((place) => atPlace2D(position2D, place))
    if (from >= 0 && atPlace2D(position2D, map.positions2D[from]!)) requestRoute(map, blockers, walk, from, goal)
    else if (walk.goal >= 0 && walk.places.length) {
      walk.goal = goal
      walk.version = -1
    } else throw new Error('Start the walk at a place on the map.')
  }
  return followRoute2D(map, blockers, walk, position2D, speed) === 'arrived'
}

export function createSequencer<Subject = undefined>(
  manager: RuleManager<Subject>,
  files: readonly SequenceFile[],
  parts: {
    talker?: Talker<Subject>
    talks?(event: StepEvent<Subject>): Talks
    walker?(who: string, event: StepEvent<Subject>): Walker | undefined
  } = {},
) {
  const definitions = new Map<string, SequenceFile>()
  for (const file of files) {
    const [issue] = fileIssues(sequenceKind, file)
    if (issue) throw new Error(issue.path.includes('params') ? `${issue.message} ${issue.fix}` : issue.message)
    definitions.set(file.id, file)
  }
  const steps = new Map<string, { run: StepRun<Subject>; schema?: z.ZodType; finish?: Finish<Subject> }>()
  function registerStep(
    name: string,
    run: StepRun<Subject>,
    params?: z.ZodType | Record<string, z.ZodType>,
    options?: { finish?: Finish<Subject> },
  ) {
    const reserved = reservedStepPrefixes.some((prefix) => name.startsWith(prefix))
    if (reserved && !Object.hasOwn(frameworkStepParams, name))
      throw new Error(`The step name "${name}" is reserved for the framework.`)
    const schema =
      params instanceof z.ZodType
        ? params
        : params
          ? z.strictObject(params)
          : reserved
            ? frameworkStepParams[name]
            : undefined
    steps.set(name, { run, ...(schema ? { schema } : {}), ...options })
  }
  function start(_state: Ticking, sequences: Sequences, id: string, who: Who<Subject> = {}) {
    const { player } = who
    if (sequences.runs.some((run) => player === undefined || holds(run, player))) return false
    const file = definitions.get(id)
    if (!file) throw new Error(`No sequence is named "${id}".`)
    for (const { step } of leaves(file)) {
      if (step.type !== 'call') continue
      const named = steps.get(step.name)
      if (!named) throw new Error(`Register the step "${step.name}" first.`)
      const { schema } = named
      if (schema && schema === frameworkStepParams[step.name]) {
        const found = cameraStepProblem(schema, step.params ?? {})
        if (found) throw new Error(`${found.message} ${found.fix}`)
      } else schema?.parse(step.params ?? {})
    }
    sequences.runs.push({ file: id, at: 0, own: [], ...(player === undefined ? {} : { player }) })
    return true
  }
  function perform(simulation: Simulation, step: Leaf, event: StepEvent<Subject>, own: StepData, skipping: boolean) {
    const { tick, memory } = event
    function elapsed(ticks?: number) {
      if (skipping) return true
      if (ticks === undefined) return false
      own.until ??= tick + ticks
      return tick >= Number(own.until)
    }
    const options = { ...event, trigger: 'sequence' }
    switch (step.type) {
      case 'move': {
        const actor = parts.walker?.(step.who, event)
        if (!actor) throw new Error(`Provide a walker for "${step.who}".`)
        return move(actor, step.to, skipping)
      }
      case 'say': {
        const talks = parts.talks?.(event)
        if (!talks || !parts.talker) throw new Error('Provide a talker and talks for "say".')
        if (step.words) {
          if (own.until !== undefined) return elapsed(step.ticks ?? spokenTicks)
          if (skipping) {
            talks.log.push([step.speaker ?? '', step.words])
            if (talks.log.length > talkLogMost) talks.log.shift()
            return true
          }
          parts.talker.say(simulation, event, talks, {
            speaker: step.speaker ?? '',
            words: step.words,
            ticks: step.ticks ?? spokenTicks,
          })
          return elapsed(step.ticks ?? spokenTicks)
        }
        if (own.opened) return !talkHolds(talks, event.player ?? 0)
        own.opened = parts.talker.open(simulation, event, talks, memory, step.talk!, step.card!, event)
        return false
      }
      case 'wait':
        return elapsed(step.ticks)
      case 'waitFor':
        return skipping || manager.test(memory, step.when, options) || elapsed(step.ticks)
      case 'give':
        manager.run(
          simulation,
          memory,
          [{ type: 'custom', name: 'items.give', params: { id: step.item, count: step.count ?? 1 } }],
          options,
        )
        return true
      case 'run':
        manager.run(simulation, memory, step.then, options)
        return true
      case 'call': {
        const named = steps.get(step.name)
        if (!named) throw new Error(`Register the step "${step.name}" first.`)
        if (!skipping) return named.run(event, step.params ?? {}, own) === 'done'
        named.finish?.(event, step.params ?? {}, own)
        return true
      }
    }
  }
  const active = new Map<SequenceRun, { skipping: boolean }>()
  function advance(
    simulation: Simulation,
    state: Ticking,
    sequences: Sequences,
    read: Reader<Subject>,
    run: SequenceRun,
    skipping: boolean,
  ) {
    const current = active.get(run)
    if (current) {
      current.skipping ||= skipping
      return
    }
    const mode = { skipping }
    active.set(run, mode)
    try {
      drive(simulation, state, sequences, read, run, mode)
    } finally {
      active.delete(run)
    }
  }
  function drive(
    simulation: Simulation,
    state: Ticking,
    sequences: Sequences,
    read: Reader<Subject>,
    run: SequenceRun,
    mode: { skipping: boolean },
  ) {
    const file = definitions.get(run.file)!
    const { memory, subject } = read(run.player)
    const event: StepEvent<Subject> = { memory, tick: gameTick(state) }
    if (subject !== undefined) event.subject = subject
    if (run.player !== undefined) event.player = run.player
    let consumed = false
    while (run.at < file.steps.length) {
      const step = file.steps[run.at]!
      const branches = step.type === 'together' ? step.steps : [step]
      if (consumed && !mode.skipping && branches.some((branch) => branch.type !== 'give' && branch.type !== 'run'))
        return
      let done = true
      for (const [index, branch] of branches.entries()) {
        const own = (run.own[index] ??= {})
        if (own['$finished']) continue
        if (branch.type === 'move' || branch.type === 'call') consumed = true
        if (perform(simulation, branch, event, own, mode.skipping)) run.own[index] = { $finished: true }
        else done = false
      }
      if (!done && mode.skipping) continue
      if (!done) return
      run.at++
      run.own = []
    }
    sequences.runs.splice(sequences.runs.indexOf(run), 1)
    setFlag(event.memory, `sequence.${run.file}.done`, true)
  }
  function skip(simulation: Simulation, state: Ticking, sequences: Sequences, read: Reader<Subject>, player = 0) {
    const run = sequences.runs.find((row) => holds(row, player))
    if (!run || !definitions.get(run.file)?.skippable) return false
    advance(simulation, state, sequences, read, run, true)
    hudEvent(simulation, 'sequences.skipped', player)
    return true
  }
  function update(simulation: Simulation, state: Ticking, sequences: Sequences, read: Reader<Subject>) {
    for (const run of sequences.runs.slice())
      if (sequences.runs.includes(run)) advance(simulation, state, sequences, read, run, false)
  }
  function registerActions(read: (event: RuleEvent<Subject>) => Sequences) {
    manager.registerCondition('sequences.running', (event) => sequenceHolds(read(event), event.player ?? 0))
    manager.registerAction(
      'sequences.start',
      (event, params) => start(event, read(event), String(params.id), event),
      actions['sequences.start'],
    )
    manager.registerAction(
      'sequences.skip',
      (event) => skip(event.simulation, event, read(event), () => event, event.player),
      actions['sequences.skip'],
      { player: true },
    )
  }
  return { registerStep, start, update, skip, registerActions }
}
