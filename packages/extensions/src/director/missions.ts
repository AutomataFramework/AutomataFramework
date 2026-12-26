import { type Simulation } from '@automataframework/core'
import type { missionSchema } from '../director-content/schema.ts'
import type { z } from 'zod'
import type { SequenceRunner, SequenceData } from '../sequences/runner.ts'
import type { StoryTurn } from './phases.ts'
type Mission = z.output<typeof missionSchema>
export type MissionState = { beat: string | null; waiting?: true }

export function advanceMission(
  file: Mission,
  positions: Record<string, MissionState>,
  turn: StoryTurn,
  simulation: Simulation,
  runner: SequenceRunner,
  subject: SequenceData,
) {
  const { beats, id } = file
  if (!Object.hasOwn(positions, id)) {
    if (file.startWhen && !turn.test(file.startWhen)) return
    Object.defineProperty(positions, id, {
      value: { beat: beats[0]!.id, waiting: true },
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  const state = positions[id]!
  if (state.beat === null) return
  const index = beats.findIndex((row) => row.id === state.beat)
  const beat = beats[index]
  if (!beat) throw Error('Unknown beat "' + state.beat + '" in "' + id + '".')
  if (file.failWhen && turn.test(file.failWhen)) {
    if (!state.waiting && beat.sequence) runner.stop(simulation, beat.sequence)
    const checkpoint =
      file.onFail === 'checkpoint' ? beats.slice(0, index + 1).findLast((row) => row.checkpoint) : undefined
    state.beat = file.onFail === 'end' ? null : (checkpoint ?? beats[0]!).id
    if (state.beat) state.waiting = true
    else delete state.waiting
    return
  }
  if (state.waiting) {
    if (beat.sequence && !runner.start(simulation, beat.sequence)) return
    delete state.waiting
    if (beat.sequence) return
  }
  if (beat.sequence && subject.sequences.runs.some((run) => run.file === beat.sequence)) return
  if (beat.doneWhen && !turn.test(beat.doneWhen)) return
  function finish() {
    turn.run(beat!.then ?? [])
    state.beat = beats[index + 1]?.id ?? null
    if (state.beat) state.waiting = true
  }
  if (beat.goal) return { goal: beat.goal, complete: Boolean(beat.sequence || beat.doneWhen), finish }
  finish()
}
