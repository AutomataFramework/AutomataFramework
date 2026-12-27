import { skippableTalks } from '../talk/reachable.ts'
import {
  type Module,
  type RuleMemory,
  type RuleManager,
  type Simulation,
  type SimulationView,
  type Json,
  sharedObject,
  interactionRules,
} from '@automataframework/core'
import { createSequencer, createSequences, type Sequences, type SequenceState } from './sequencer.ts'
import { readSequence, sequenceKind, type SequenceFile } from '../sequence-content/sequence-actions-schema.ts'
import { resume } from '../sequence-flow/paths.ts'
import { createTalker, createTalks, type Talks } from '../talk/talk.ts'
import type { DialogueFile } from '../talk/schema.ts'

/** Controls the execution of scripted sequences. */
export type SequenceRunner = Module & {
  start(simulation: Simulation, id: string, who?: { player?: number }): boolean
  stop(simulation: Simulation, id: string): void
  skip(simulation: Simulation, id: string): boolean
  running(simulation: SimulationView | Simulation): readonly SequenceState[]
}
/** Combines sequence, dialogue and rule state. */
export type SequenceData = { sequences: Sequences; memory: RuleMemory; talks: Talks }
/**
 * Creates a sequence runner with dialogue support.
 * @param manager - Rule manager for sequence state.
 * @param files - Sequence definitions.
 * @param dialogues - Dialogue resources used by steps.
 */
export function createSequenceRunner(
  manager: RuleManager<SequenceData>,
  files: readonly SequenceFile[],
  dialogues: readonly DialogueFile[] = [],
) {
  const definitions = new Map(files.map((file) => [file.id, readSequence(file)]))
  const state = sharedObject('sceneDirector', {
    create: (): SequenceData => ({
      sequences: createSequences(),
      memory: manager.createMemory(),
      talks: createTalks(),
    }),
    save: (data) => data as Json,
    load(saved) {
      const data = saved as SequenceData
      for (const run of data.sequences.runs) {
        resume(definitions, run, true)
      }
      return data
    },
  })
  const talker = createTalker(manager, dialogues, skippableTalks([...definitions.values()], dialogues))
  const runner = createSequencer(manager, files, { talker, talks: (event) => event.subject!.talks })
  function read(simulation: Simulation | SimulationView) {
    const subject = simulation.shared(state) as SequenceData
    return () => ({ subject, memory: subject.memory })
  }
  runner.registerActions((event) => event.subject!.sequences)
  talker.registerActions((event) => event.subject!.talks)
  const director = {
    name: 'sequences',
    state,
    talker,
    build(engine) {
      engine
        .actions(...manager.gameActions())
        .shared(
          state,
          interactionRules(manager, (simulation) => read(simulation)()),
        )
        .kinds(sequenceKind)
        .systems({
          onTick: [
            (simulation) => {
              runner.update(simulation, simulation, simulation.shared(state).sequences, read(simulation))
            },
          ],
        })
        .observers(
          ...manager.observers(
            (simulation) => simulation.shared(state).memory,
            (simulation) => simulation.shared(state),
          ),
        )
    },
    start(simulation, id, who = {}) {
      return runner.start(simulation, simulation.shared(state).sequences, id, who)
    },
    stop(simulation, id) {
      const { sequences, talks } = simulation.shared(state)
      for (const run of sequences.runs.slice())
        if (run.file === id) {
          if (talks.open[run.player ?? 0]?.owner?.startsWith(id + '/')) talker.close(talks, run.player)
          runner.stop(simulation, sequences, run)
        }
    },
    skip(simulation, id) {
      const sequences = simulation.shared(state).sequences
      const run = sequences.runs.find((item) => item.file === id)
      return !!run && runner.skip(simulation, simulation, sequences, read(simulation), run.player, id)
    },
    running(simulation) {
      const data = read(simulation)
      return runner.running(simulation, data().subject.sequences, data)
    },
  } satisfies SequenceRunner & { state: typeof state; talker: typeof talker }
  return director
}
