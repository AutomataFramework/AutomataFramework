import type { RuleCondition } from '@automataframework/core'
import type { Leaf, SequenceStep } from '../sequence-content/sequence-actions-schema.ts'
import { begins, type Library, type SequencePlace, type SequenceRun } from './paths.ts'

type Turn = {
  tick: number
  scopes: readonly (readonly string[])[] | undefined
  test(conditions: RuleCondition[]): boolean
  perform(step: Leaf, place: SequencePlace, skip: boolean, file: string): boolean
  blocked(hold: boolean): boolean
}

type Cursor = {
  file: string
  path: string[]
  saved: SequencePlace[]
  hold: boolean
  skip: boolean
  spent: { tick: boolean }
}

type Parallel = Extract<SequenceStep, { type: 'parallel' }>
export function drive(files: Library, run: SequenceRun, turn: Turn) {
  const root = files.get(run.file)!
  function list(steps: SequenceStep[], cursor: Cursor): SequencePlace[] {
    const { path: base, saved } = cursor
    const current = saved[0]?.path[base.length]
    const first = current === undefined ? 0 : steps.findIndex((step) => step.id === current)
    for (let index = first; index < steps.length; index++) {
      const step = steps[index]!
      const path = [...base, step.id]
      const here = index === first ? saved : []
      const skip = cursor.skip || !!turn.scopes?.some((scope) => begins(path, scope))
      const protectedStep = skip && 'skippable' in step && step.skippable === false
      const outside = turn.scopes && !skip && !turn.scopes.some((scope) => begins(scope, path))
      if (protectedStep || outside) return here.length ? here : [{ path, own: {} }]
      const open = visit(step, { ...cursor, path, skip, saved: here, hold: step.holdControls ?? cursor.hold })
      if (open.length) return open
    }
    return []
  }
  function visit(step: SequenceStep, cursor: Cursor): SequencePlace[] {
    const { path, hold, skip, spent, file } = cursor
    const place = cursor.saved[0] ?? { path, own: {} }
    const entered = place.path.length > path.length
    const nested = { ...cursor, saved: entered ? cursor.saved : [] }
    switch (step.type) {
      case 'sequence':
        return list(files.get(step.sequence)!.steps, { ...nested, file: step.sequence })
      case 'block':
        return list(step.steps, nested)
      case 'if': {
        const side = entered ? (place.path[path.length] as 'then' | 'else') : turn.test(step.when) ? 'then' : 'else'
        return list(step[side] ?? [], { ...nested, path: [...path, side] })
      }
      case 'parallel':
        return parallel(step, nested)
    }
    if (!skip && turn.blocked(hold)) return [{ ...place, waiting: true }]
    delete place.waiting
    if (!skip && spent.tick && step.type !== 'give' && step.type !== 'run' && step.type !== 'checkpoint') return [place]
    if (step.type === 'move' || step.type === 'call') spent.tick = true
    return turn.perform(step, place, skip, file) ? [] : [place]
  }

  function lanes(step: Parallel, cursor: Cursor) {
    const result: SequencePlace[] = []
    let consumed = cursor.spent.tick
    for (const lane of step.lanes) {
      const path = [...cursor.path, lane.id]
      const saved = cursor.saved.filter((place) => begins(place.path, path))
      // Once a parallel has begun, a missing lane has already finished.
      if (cursor.saved.length && !saved.length) continue
      const spent = { tick: cursor.spent.tick }
      result.push(...list(lane.steps, { ...cursor, path, saved, spent }))
      consumed ||= spent.tick
    }
    cursor.spent.tick = consumed
    return result
  }
  function parallel(step: Parallel, cursor: Cursor) {
    const key = cursor.path.join('/')
    if (step.maxTicks) (run.ends ??= {})[key] ??= turn.tick + step.maxTicks
    let open = lanes(step, cursor)
    if (!turn.scopes && !cursor.skip && open.length) {
      const expired = turn.tick >= (run.ends?.[key] ?? Infinity)
      if (expired || (step.until && turn.test(step.until))) open = lanes(step, { ...cursor, saved: open, skip: true })
    }
    if (!open.length && run.ends) {
      delete run.ends[key]
      if (!Object.keys(run.ends).length) delete run.ends
    }
    return open
  }
  run.places = list(root.steps, {
    file: root.id,
    path: [],
    saved: run.places,
    hold: root.holdControls,
    skip: false,
    spent: { tick: false },
  })
}
