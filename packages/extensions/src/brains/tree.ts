import type { WrittenCondition } from '@automataframework/core'
import type { BrainNode } from './schema.ts'

/** Records the current behaviour stack, path and wait deadline. */
export type BrainState = { stack: string[]; path: number[]; waitUntil: number }
/** Indexes actor behaviour state by name. */
export type Brains = Record<string, BrainState>
/** Reports the progress of a behaviour. */
export type BrainStatus = 'running' | 'done' | 'failed'
/** Implements an action a brain can perform. */
export type BrainAction<Subject> = (subject: Subject, params: Record<string, unknown>) => BrainStatus

export function restart(own: BrainState): void {
  own.path.length = 0
  own.waitUntil = 0
}

export function runTree<Subject>(
  own: BrainState,
  tree: BrainNode,
  tick: number,
  subject: Subject,
  actions: Map<string, BrainAction<Subject>>,
  passes: (conditions: WrittenCondition[]) => boolean,
): BrainStatus {
  function visit(node: BrainNode, depth: number): BrainStatus {
    switch (node.type) {
      case 'condition':
        return passes(node.when) ? 'done' : 'failed'
      case 'wait':
        if (!own.waitUntil) own.waitUntil = tick + node.ticks
        if (tick < own.waitUntil) return 'running'
        own.waitUntil = 0
        return 'done'
      case 'action': {
        const run = actions.get(node.name)
        if (!run) throw new Error(`Register the brain action "${node.name}" first.`)
        return run(subject, node.params ?? {})
      }
      case 'sequence':
      case 'selector': {
        const advance = node.type === 'sequence' ? 'done' : 'failed'
        for (let index = own.path[depth] ?? 0; index < node.children.length; index++) {
          const child = node.children[index]
          if (!child) continue
          own.path[depth] = index
          const result = visit(child, depth + 1)
          if (result === 'running') return result
          own.path.length = depth
          if (result !== advance) return result
        }
        return advance
      }
    }
  }
  return visit(tree, 0)
}
