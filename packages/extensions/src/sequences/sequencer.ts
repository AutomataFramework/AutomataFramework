import { registerTriggers } from './triggers.ts'
import {
  action,
  type ActionCall,
  gameTick,
  checkpoint,
  findSubject,
  placeSubject,
  type Subject as Actor,
  type SimulationView,
  type Condition,
} from '@automataframework/core'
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
import { drive } from '../sequence-flow/drive.ts'
import {
  inspect,
  refresh,
  resume,
  type Sequences,
  type SequenceRun,
  type StepData,
  type SequencePlace,
} from '../sequence-flow/paths.ts'
import { sequenceStates } from '../sequence-flow/state.ts'
import { canSkipRun } from '../sequence-flow/permission.ts'
import { cameraStep, releaseShots } from './camera.ts'
export type { Sequences, SequenceRun, StepData, SequencePlace }
export type { SequenceState, ConditionTrace } from '../sequence-flow/state.ts'
import type { PathsFile } from '../paths/schema.ts'
import { createPathMap, type Blockers, type PathMap } from '../paths/map.ts'
import { type Walk, atPlace2D, currentPlace, createWalk, requestRoute, followRoute2D } from '../paths/walk.ts'
import { spokenTicks, talkLogMost, type Talks, type Talker, type Who } from '../talk/talk.ts'
import {
  actions,
  frameworkStepParams,
  leaves,
  reservedStepPrefixes,
  readSequence,
  validateSequences,
  type Leaf,
  type SequenceFile,
} from '../sequence-content/sequence-actions-schema.ts'
/** Creates an empty list of active sequences. */
export const createSequences = (): Sequences => ({ runs: [] })
/** Supplies a step with timing, participants and rule memory. */
export type StepEvent<Subject = undefined> = Who<Subject> & { tick: number; memory: RuleMemory }
type Params = Record<string, unknown>
/** Advances one scripted step and reports its status. */
export type StepRun<Subject> = (event: StepEvent<Subject>, params: Params, own: StepData) => 'running' | 'done'
type Finish<Subject> = (event: StepEvent<Subject>, params: Params, own: StepData) => void
type Reader<Subject> = (player?: number) => { memory: RuleMemory; subject?: Subject }
/** Combines navigation state, position and speed for scripted movement. */
export type Walker = { map: PathMap; blockers: Blockers; walk: Walk; position2D: Vector2D; speed: number }
const holds = (run: SequenceRun, player?: number) => run.player === undefined || run.player === player
/**
 * Checks whether a sequence holds a player's controls.
 * @param sequences - Running sequences.
 * @param player - Player to check.
 */
export function sequenceHolds(sequences: Sequences, player: number) {
  return sequences.runs.some((run) => holds(run, player) && run.holdControls !== false)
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

function eventOf<Subject>(call: ActionCall) {
  if (!call.rule) throw Error('Run sequence actions from a rule or sequence.')
  return call.rule as RuleEvent<Subject>
}

function stop(simulation: Simulation, sequences: Sequences, run: SequenceRun) {
  releaseShots(simulation, run)
  const index = sequences.runs.indexOf(run)
  if (index >= 0) sequences.runs.splice(index, 1)
}

/**
 * Builds a sequencer with optional dialogue and walking services.
 * @param manager - Rule manager for scripted actions.
 * @param files - Sequence definitions.
 * @param parts - Services used by individual steps.
 */
export function createSequencer<Subject = undefined>(
  manager: RuleManager<Subject>,
  files: readonly SequenceFile[],
  parts: {
    talker?: Talker<Subject>
    talks?(event: StepEvent<Subject>): Talks
    walker?(who: string, event: StepEvent<Subject>): Walker | undefined
  } = {},
) {
  const definitions = new Map(files.map((file) => [file.id, readSequence(file)]))
  validateSequences([...definitions.values()])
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
  function start(state: Ticking | Simulation, sequences: Sequences, id: string, who: Who<Subject> = {}) {
    const { player } = who
    const file = definitions.get(id)
    if (!file) throw Error('No sequence is named "' + id + '".')
    const source = files.find((input) => input.id === id)!
    if (source.format < 3) readSequence(source)
    const run: SequenceRun = {
      file: id,
      ...(player !== undefined && { player }),
      places: [{ path: [file.steps[0]!.id], own: {} }],
    }
    refresh(definitions, run)
    if (
      sequences.runs.some(
        (other) =>
          (player === undefined || holds(other, player)) &&
          (other.file === id || (run.holdControls && other.holdControls !== false)),
      )
    )
      return false
    for (const { step } of leaves(file)) {
      if (step.type !== 'call') continue
      const named = steps.get(step.name)
      const definition = 'plan' in state ? manager.gameAction(state, step.name) : undefined
      if (!named && !definition && !manager.hasAction(step.name))
        throw Error('Register the step "' + step.name + '" first.')
      const params = named?.schema ?? definition?.params
      params?.parse(step.params === undefined ? {} : step.params)
    }
    sequences.runs.push(run)
    return true
  }
  function perform(
    simulation: Simulation,
    step: Leaf,
    event: StepEvent<Subject>,
    place: SequencePlace,
    skipping: boolean,
    run: SequenceRun,
    file: string,
  ) {
    const { own, path } = place
    const { tick, memory } = event
    function elapsed(ticks?: number) {
      if (skipping) return true
      if (ticks === undefined) return false
      own.until ??= tick + ticks
      return tick >= Number(own.until)
    }
    const options = { ...event, view: simulation, trigger: 'sequence', finish: skipping }
    switch (step.type) {
      case 'move': {
        const actor = parts.walker?.(step.who, event)
        if (skipping && !actor && findSubject(simulation, step.who, event.player)) {
          const map = createPathMap(simulation.content<PathsFile>('paths', definitions.get(file)!.paths!))
          const destination = map.places.get(step.to)
          if (destination === undefined) throw Error('Unknown place "' + step.to + '".')
          placeSubject(simulation, step.who, map.positions2D[destination]!, event.player)
          return true
        }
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
        const owner = run.file + '/' + path.join('/')
        const player = event.player ?? 0
        if (skipping) {
          parts.talker.finish(simulation, talks, memory, step.talk!, step.card!, owner, !!own.opened, event)
          return true
        }
        if (own.opened) return talks.open[player]?.owner !== owner
        own.opened = parts.talker.open(simulation, event, talks, memory, step.talk!, step.card!, event)
        if (own.opened) talks.open[player]!.owner = owner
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
      case 'camera2D':
      case 'camera3D':
        return cameraStep(simulation, run, step, own, tick, skipping)
      case 'checkpoint':
        run.checkpoint = path
        if (!skipping) checkpoint(simulation)
        return true
      case 'call': {
        const definition = manager.gameAction(simulation, step.name)
        const params = step.params === undefined ? {} : step.params
        if (definition) {
          const { player, subject } = event
          const call = {
            rule: options,
            own,
            ...(player !== undefined && { player }),
            ...((typeof subject === 'string' || typeof subject === 'number') && { subject: subject as Actor }),
          }
          const values = definition.params.parse(params)
          if (skipping) {
            definition.finish?.(simulation, values, call)
            return true
          }
          return definition.run(simulation, values, call) === 'done'
        }
        if (!params || typeof params !== 'object' || Array.isArray(params))
          throw Error('Use named settings for a legacy action.')
        const named = steps.get(step.name)
        if (named) {
          if (!skipping) return named.run(event, params, own) === 'done'
          named.finish?.(event, params, own)
          return true
        }
        if (!manager.hasAction(step.name)) throw Error('Register the step "' + step.name + '" first.')
        manager.run(simulation, memory, [{ type: 'custom', name: step.name, params }], options)
        return true
      }
    }
  }
  const active = new Map<SequenceRun, { scopes: readonly (readonly string[])[] | undefined }>()
  function advance(
    simulation: Simulation,
    state: Ticking | Simulation,
    sequences: Sequences,
    read: Reader<Subject>,
    run: SequenceRun,
    skipping: boolean,
  ) {
    resume(definitions, run)
    const mode = { scopes: skipping ? inspect(definitions, run).scopes : undefined }
    const current = active.get(run)
    if (current) {
      current.scopes = mode.scopes
      return
    }
    active.set(run, mode)
    try {
      const event: StepEvent<Subject> = {
        ...read(run.player),
        tick: gameTick(state),
        ...(run.player !== undefined && { player: run.player }),
      }
      drive(definitions, run, {
        tick: event.tick,
        get scopes() {
          return mode.scopes
        },
        test: (when: Condition[]) => manager.test(event.memory, when, { ...event, view: simulation }),
        perform: (step, place, ending, file) => perform(simulation, step, event, place, ending, run, file),
        blocked: (hold) =>
          hold &&
          sequences.runs.some(
            (other) => other !== run && other.holdControls && (run.player === undefined || holds(other, run.player)),
          ),
      })
      if (run.places.length) refresh(definitions, run)
      else {
        stop(simulation, sequences, run)
        setFlag(event.memory, 'sequence.' + run.file + '.done', true)
      }
    } finally {
      active.delete(run)
    }
  }
  function skip(
    simulation: Simulation,
    state: Ticking | Simulation,
    sequences: Sequences,
    read: Reader<Subject>,
    player = 0,
    id?: string,
  ) {
    const run = sequences.runs.find((row) => holds(row, player) && (!id || row.file === id))
    if (!run) return false
    resume(definitions, run)
    if (!canSkipRun(run, () => false)) return false
    advance(simulation, state, sequences, read, run, true)
    hudEvent(simulation, 'sequences.skipped', player)
    return true
  }
  function running(simulation: Simulation | SimulationView, sequences: Sequences, read: Reader<Subject>) {
    return sequenceStates(simulation, definitions, sequences, manager, read)
  }
  function update(simulation: Simulation, state: Ticking | Simulation, sequences: Sequences, read: Reader<Subject>) {
    for (const run of sequences.runs.slice())
      if (sequences.runs.includes(run)) advance(simulation, state, sequences, read, run, false)
  }
  function registerActions(read: (event: RuleEvent<Subject>) => Sequences) {
    registerTriggers(manager, definitions, read)
    manager.registerCondition('sequences.running', (event) =>
      read(event).runs.some((run) => holds(run, event.player ?? 0)),
    )
    function begin(simulation: Simulation, { id }: { id: string }, call: ActionCall) {
      const event = eventOf<Subject>(call)
      start(simulation, read(event), id, event)
    }
    manager.registerGameAction(
      action({
        name: 'sequences.start',
        label: 'Start sequence',
        params: actions['sequences.start'],
        run(simulation, params, call) {
          begin(simulation, params, call)
          return 'done'
        },
        finish: begin,
      }),
    )
    manager.registerGameAction(
      action({
        name: 'sequences.skip',
        label: 'Skip sequence',
        params: actions['sequences.skip'],
        run(simulation, _params, call) {
          const event = eventOf<Subject>(call)
          skip(simulation, event, read(event), () => event, event.player)
          return 'done'
        },
      }),
      { player: true },
    )
  }
  return { registerStep, start, update, skip, stop, running, registerActions }
}
