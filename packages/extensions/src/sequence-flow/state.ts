import {
  gameTick,
  flagOf,
  itemCountOf,
  qualityOf,
  subjectDistance,
  type Json,
  type Simulation,
  type SimulationView,
  type RuleCondition,
  type RuleMemory,
  type RuleManager,
} from '@automataframework/core'
import { inspect, type Sequences, type Library } from './paths.ts'

export type ConditionTrace = {
  readonly id: string
  readonly passed: boolean
  readonly found?: Json
  readonly needed?: Json
  readonly of?: readonly ConditionTrace[]
}
type Wait =
  | { reason: 'ticks'; left: number }
  | { reason: 'conditions'; conditions: ConditionTrace[]; left?: number }
  | { reason: 'words' | 'place' | 'lanes' | 'controls' | 'action' }
type Early = { path: readonly string[]; until: ConditionTrace[]; left?: number }
export type SequenceState = {
  readonly id: string
  readonly player?: number
  readonly lanes: readonly { path: readonly string[]; holdControls: boolean; waitsFor?: Wait }[]
  readonly early: readonly Early[]
}

export function sequenceStates<Subject>(
  simulation: Simulation | SimulationView,
  files: Library,
  sequences: Sequences,
  manager: RuleManager<Subject>,
  read: (player?: number) => { memory: RuleMemory; subject?: Subject },
): SequenceState[] {
  const tick = gameTick(simulation)
  const remaining = (end?: number) => (end === undefined ? {} : { left: Math.max(0, end - tick) })
  return sequences.runs.map((run) => {
    const { memory, ...context } = read(run.player)
    const options = { ...context, tick, view: simulation, ...(run.player !== undefined && { player: run.player }) }
    function trace(test: RuleCondition): ConditionTrace {
      const passed = manager.test(memory, [test], options)
      const result = { id: test.id, passed }
      switch (test.type) {
        case 'near':
          return {
            ...result,
            found: subjectDistance(simulation, test.who, test.target, run.player) ?? null,
            needed: test.within,
          }
        case 'flag':
          return { ...result, found: flagOf(memory, test.name), needed: test.value }
        case 'quality':
          return { ...result, found: qualityOf(memory, test.name), needed: test.value }
        case 'item':
          return {
            ...result,
            found: itemCountOf(memory, test.name),
            needed: {
              ...(test.atLeast !== undefined && { atLeast: test.atLeast }),
              ...(test.atMost !== undefined && { atMost: test.atMost }),
            },
          }
        case 'custom':
          return { ...result, found: passed, needed: true }
      }
    }
    const early = new Map<string, Early>()
    const lanes = inspect(files, run).lanes.map(({ place, step, hold, early: groups }) => {
      for (const group of groups) {
        const key = group.path.join('/')
        if (!early.has(key))
          early.set(
            key,
            Object.assign({ path: group.path, until: group.step.until?.map(trace) ?? [] }, remaining(run.ends?.[key])),
          )
      }
      const until = place.own.until
      function wait(): Wait | undefined {
        if (place.waiting) return { reason: 'controls' }
        if (step.type === 'waitFor')
          return Object.assign(
            { reason: 'conditions' as const, conditions: step.when.map(trace) },
            remaining(typeof until === 'number' ? until : undefined),
          )
        if (step.type === 'say') return { reason: 'words' }
        if (typeof until === 'number') return { reason: 'ticks', left: Math.max(0, until - tick) }
        if (step.type === 'call') return { reason: 'action' }
        if (step.type === 'move') return { reason: 'place' }
        if (step.type === 'parallel') return { reason: 'lanes' }
      }
      const waitsFor = wait()
      const lane = { path: place.path, holdControls: hold }
      return waitsFor ? Object.assign(lane, { waitsFor }) : lane
    })
    return { id: run.file, ...(run.player !== undefined && { player: run.player }), lanes, early: [...early.values()] }
  })
}
