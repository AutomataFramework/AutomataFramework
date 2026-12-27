import type { Sequence, SequenceStep } from '../sequence-content/sequence-actions-schema.ts'
/** Stores scalar values local to a step. */
export type StepData = Record<string, number | boolean | string>
/** Tracks a step path, local data and wait state. */
export type SequencePlace = { path: readonly string[]; own: StepData; waiting?: true }
/** Records progress through one running sequence. */
export type SequenceRun = {
  file: string
  player?: number
  places: SequencePlace[]
  ends?: Record<string, number>
  checkpoint?: readonly string[]
  camera2D?: string
  camera3D?: string
  holdControls?: boolean
  canSkip?: boolean
}
/** Collects active sequence runs. */
export type Sequences = { runs: SequenceRun[] }
export type Library = ReadonlyMap<string, Sequence>
export const begins = (path: readonly string[], base: readonly string[]) =>
  base.every((id, index) => path[index] === id)
function locate(files: Library, file: Sequence, path: readonly string[]) {
  let steps = file.steps
  let hold = file.holdControls
  let scope: readonly string[] | undefined = file.skippable ? [] : undefined
  let protectedStep = false
  const early: { path: readonly string[]; step: Extract<SequenceStep, { type: 'parallel' }> }[] = []
  for (let index = 0; index < path.length; index++) {
    const step = steps.find((row) => row.id === path[index])
    if (!step) return
    hold = step.holdControls ?? hold
    if ('skippable' in step) {
      if (step.skippable === false) protectedStep = true
      else if (step.skippable) scope ??= path.slice(0, index + 1)
    }
    if (step.type === 'parallel' && (step.until || step.maxTicks)) early.push({ path: path.slice(0, index + 1), step })
    if (index === path.length - 1) return { step, hold, scope, protectedStep, early }
    switch (step.type) {
      case 'block':
        steps = step.steps
        break
      case 'sequence':
        steps = files.get(step.sequence)!.steps
        break
      case 'parallel':
        index++
        steps = step.lanes.find((lane) => lane.id === path[index])?.steps ?? []
        break
      case 'if': {
        const side = path[++index]
        steps = side === 'then' ? step.then : side === 'else' ? (step.else ?? []) : []
        break
      }
      default:
        return
    }
  }
}
export function inspect(files: Library, run: SequenceRun) {
  const file = files.get(run.file)!
  const lanes = run.places.map((place) => ({ ...locate(files, file, place.path)!, place }))
  const scopes = lanes.some((lane) => lane.protectedStep) ? [] : lanes.flatMap(({ scope }) => (scope ? [scope] : []))
  return { lanes, scopes }
}
export function refresh(files: Library, run: SequenceRun) {
  const { lanes, scopes } = inspect(files, run)
  run.holdControls = lanes.some((lane) => lane.hold && !lane.place.waiting)
  run.canSkip = scopes.length > 0
}
export function resume(files: Library, run: SequenceRun, loading = false) {
  const file = files.get(run.file)!
  if (!run.places && 'at' in run && 'own' in run) {
    const old = run as SequenceRun & { at?: number; own?: StepData[] }
    const id = 'step-' + ((old.at ?? 0) + 1)
    const step = file.steps.find((row) => row.id === id)
    const path = [id]
    run.places =
      step?.type === 'parallel'
        ? step.lanes.flatMap((lane, index) => {
            const own = old.own?.[index] ?? {}
            return own.$finished ? [] : [{ path: [...path, lane.id, lane.steps[0]!.id], own }]
          })
        : [{ path, own: old.own?.[0] ?? {} }]
    delete old.at
    delete old.own
  }
  if (run.places.some(({ path }) => !locate(files, file, path))) {
    const checkpoint = run.checkpoint && locate(files, file, run.checkpoint)?.step.type === 'checkpoint'
    const path = checkpoint ? run.checkpoint! : [file.steps[0]!.id]
    console.info('Resuming ' + file.id + (checkpoint ? ' at checkpoint ' : ' at start ') + path.join('/'))
    run.places = [{ path, own: {} }]
    delete run.ends
  } else if (loading) console.info('Resuming ' + run.file + ' at its saved steps.')
  refresh(files, run)
}
