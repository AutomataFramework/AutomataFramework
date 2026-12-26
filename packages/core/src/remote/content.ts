import { loadedKey, loadedIn } from '../content/load-game-content.ts'
import { copy } from '../develop/revisions.ts'
import { debugSession } from '../develop/module.ts'
import { type Snapshot, swapContent } from '../content-set/snapshot.ts'
import type { Transaction } from '../edits/types.ts'
import type { Renderer, Simulation } from '../engine/types.ts'
import { referenceGraph } from '../references/graph.ts'
import { runOf } from '../simulation/run.ts'
import { swapPaused } from '../simulation/renderer.ts'
import { invertTransaction } from '../transactions/apply.ts'
import { projectKinds } from '../transactions/check.ts'
import { editContent, filesOf } from '../transactions/live.ts'
import { createSimulationHost } from '../world/host.ts'
import type { TimeTravel } from '../develop/travel.ts'

export function edits(renderer: Renderer, simulation: Simulation, time: TimeTravel) {
  const run = runOf(simulation)
  const history: Transaction[] = []
  let original: Snapshot | undefined
  const current = () =>
    original ??
    (debugSession(run.own).files.edits.length
      ? (debugSession(run.own).files.at(time.tick) as Snapshot)
      : (run.contentSet as Snapshot))
  const files = () => {
    const loaded = copy(current())
    return filesOf(loaded, projectKinds(loaded.kinds))
  }
  function show(next: Snapshot) {
    if (time.paused) swapPaused(renderer, simulation, next)
    else run.swap(next)
  }
  function cancel() {
    if (!original) return
    debugSession(run.own).files.cancel(time.tick)
    show(original)
    original = undefined
  }
  function apply(transaction: Transaction, preview = false, undo = false) {
    const base = current()
    const loaded = copy(base)
    const host = createSimulationHost()
    let result
    try {
      host.parts.set(loadedKey, loaded)
      result = editContent(host, transaction)
    } finally {
      host.destroy()
    }
    if (!result.ok) return result
    const recorded = { ...transaction, ops: result.ops }
    const revisions = debugSession(run.own).files
    if (preview) {
      show(loaded.current)
      revisions.preview(time.tick, recorded, loaded.current, base)
      original = base
    } else {
      if (time.tick < time.last) throw Error('Resume from this tick before editing recorded history.')
      revisions.cancel(time.tick)
      const live = loadedIn(run.own)
      if (live) {
        Object.assign(live, { written: loaded.written, manifest: loaded.manifest })
        swapContent(live, loaded.current)
      }
      original = undefined
      revisions.add(time.tick, recorded, loaded.current)
      show(loaded.current)
      if (undo) history.pop()
      else history.push(recorded)
    }
    return { ok: true, changed: result.changed, revision: loaded.current.revision }
  }
  return {
    cancel,
    methods: {
      'content.read': (file?: string) => (file ? files().get(file) : Object.fromEntries(files())),
      'content.graph': () => referenceGraph(files(), projectKinds(copy(current()).kinds)),
      'content.submit': (transaction: Transaction) => apply(transaction),
      'content.undo': () => {
        const last = history.at(-1)
        if (!last) throw Error('No transaction to undo.')
        return apply(invertTransaction(last, 'undo-' + last.id, current().revision), false, true)
      },
      'content.preview': (transaction: Transaction) => apply(transaction, true),
      'content.swapPaused': (transaction: Transaction) => {
        if (!time.paused) throw Error('Pause the game before swapping content.')
        return apply(transaction, true)
      },
      'content.cancelPreview': cancel,
    },
  }
}
