import {
  type Module,
  type RuleManager,
  type SharedKey,
  type Simulation,
  type SimulationView,
  type WorldStateFile,
  type RulesFile,
  type Json,
  createRuleManager,
  gameTick,
  subjectDistance,
  sharedObject,
  worldStateKind,
  qualityOf,
  coreKinds,
  kind,
} from '@automataframework/core'
import {
  directorKind,
  directorSchema,
  missionKind,
  missionSchema,
  type MissionFile,
  type DirectorFile,
} from '../director-content/schema.ts'
import { type ScheduleFile, scheduleKind } from '../brains/schedule.ts'
import { type BrainFile, brainKind } from '../brains/schema.ts'
import { createBrainRunner } from '../brains/brains.ts'
import type { Brains } from '../brains/tree.ts'
import { completeGoal, goalStatus, registerGoalActions, type GoalStatus } from '../journal/goals.ts'
import { goalsSchema, type GoalsFile } from '../journal/schema.ts'
import { createSequenceRunner, type SequenceData } from '../sequences/runner.ts'
import type { DialogueFile } from '../talk/schema.ts'
import type { SequenceFile } from '../sequence-content/sequence-actions-schema.ts'
import { phasePlan, type PhaseState, type StoryTurn } from './phases.ts'
import { musicKind, type MusicFile } from '../director-content/music.ts'
import { pacingPlan, type PacingState } from './pacing.ts'
import { musicPlan, type MusicState } from './music.ts'
import { advanceMission, type MissionState } from './missions.ts'

type View = Simulation | SimulationView
/** Exposes phase, tension and goals to game systems. */
export type GameDirector = {
  phase(simulation: View): string
  tension(simulation: View): number
  goals(simulation: View): readonly { id: string; status: GoalStatus }[]
}
type DirectorState = PhaseState & PacingState & MusicState & { missions: Record<string, MissionState>; brains: Brains }
/** Collects director settings and related game content. */
export type DirectorFiles = {
  director: DirectorFile
  music?: MusicFile | readonly MusicFile[]
  worldState?: WorldStateFile
  rules?: readonly RulesFile[]
  missions?: readonly MissionFile[]
  sequences?: readonly SequenceFile[]
  dialogues?: readonly DialogueFile[]
  goals?: GoalsFile
  schedules?: readonly ScheduleFile[]
  brains?: readonly BrainFile[]
}
const goalsKind = kind({ name: 'goals', format: 1, path: 'content/{id}.json', schema: goalsSchema })

/** Combines director state with rules, sequences and behaviour runners. */
export type DirectorModule = Module &
  GameDirector & {
    state: SharedKey<DirectorState, 'gameDirector'>
    rules: RuleManager<SequenceData>
    sequences: ReturnType<typeof createSequenceRunner>
    brains: ReturnType<typeof createBrainRunner<SequenceData>>
  }
/**
 * Builds a game director module from its content.
 * @param files - Director configuration and supporting files.
 */
export function directorModule(files: DirectorFiles): DirectorModule {
  const director = directorSchema.parse(files.director)
  const missions = (files.missions ?? []).map((file) => missionSchema.parse(file))
  const goals = files.goals ?? goalsSchema.parse({ kind: 'goals', format: 1, id: 'goals', goals: [] })
  const state = sharedObject('gameDirector', {
    create: (): DirectorState => ({
      stack: [director.phases[0]!.id],
      missions: {},
      brains: Object.fromEntries(
        (files.brains ?? []).map((brain) => [brain.id, { stack: [], path: [], waitUntil: 0 }]),
      ),
    }),
    save: (value) => value as Json,
    load: (value) => value as DirectorState,
  })
  const read = (simulation: Simulation) => simulation.shared(state)
  const phases = phasePlan(director, read)
  const scores = files.music ?? []
  const music = musicPlan('kind' in scores ? [scores] : scores, read)
  const rules = createRuleManager<SequenceData>(files.worldState)
  const pace = director.pacing && pacingPlan(director.pacing, rules, read)
  rules.registerGameAction(phases.ask)
  rules.registerGameAction(music.change)
  rules.registerTrigger('tick')
  registerGoalActions(rules, goals)
  const sequences = createSequenceRunner(rules, files.sequences ?? [], files.dialogues)
  const brains = createBrainRunner(rules, files.schedules, director.dayTicks)
  for (const file of files.rules ?? []) {
    for (const rule of file.rules) rules.registerTrigger(rule.trigger)
    rules.addRules(file)
  }
  function update(simulation: Simulation) {
    const tick = gameTick(simulation)
    const own = simulation.shared(state)
    const subject = simulation.shared(sequences.state)
    const { memory } = subject
    const options = { tick, subject, view: simulation }
    rules.fire(simulation, memory, 'tick', { ...options, mode: 'all' })
    const turn: StoryTurn = {
      test: (list) => rules.test(memory, list, options),
      run: (list) => rules.run(simulation, memory, list, options),
    }
    phases.update(own, turn)
    const pending = missions.map((mission) =>
      advanceMission(mission, own.missions, turn, simulation, sequences, subject),
    )
    for (const beat of pending) {
      if (
        beat &&
        (goalStatus(goals, memory, beat.goal) === 'done' ||
          (beat.complete && completeGoal(simulation, goals, memory, beat.goal)))
      )
        beat.finish()
    }
    for (const brain of files.brains ?? []) {
      const distance = subjectDistance(simulation, brain.id, 'player')
      const near = distance !== undefined && distance <= brain.near.steps * brain.near.stepSize
      brains.update(simulation, own.brains[brain.id]!, brain, memory, subject, near)
    }
    pace?.(own, memory, turn)
    music.update(simulation, own, memory, phases.music(own.stack[0]!))
  }
  const module: Module = {
    audioQuality: (simulation, name) => qualityOf(simulation.shared(sequences.state).memory, name),
    requestMusic: music.request,
    name: 'director',
    build(engine) {
      sequences.build(engine)
      engine
        .shared(state, music.fade)
        .kinds(
          directorKind,
          musicKind,
          missionKind,
          scheduleKind,
          brainKind,
          worldStateKind,
          goalsKind,
          coreKinds.rules,
        )
        .systems({ onTick: [update] })
    },
  }
  const view: GameDirector = {
    phase: (simulation) => simulation.shared(state).stack[0]!,
    tension(simulation) {
      if (!director.pacing) return 0
      const value = qualityOf(simulation.shared(sequences.state).memory, director.pacing.quality)
      return typeof value === 'number' ? value : 0
    },
    goals(simulation) {
      const { memory } = simulation.shared(sequences.state)
      return goals.goals.map(({ id }) => ({ id, status: goalStatus(goals, memory, id) }))
    },
  }
  return { ...module, ...view, state, rules, sequences, brains }
}
