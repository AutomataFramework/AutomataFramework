import { attachment } from '../geometry/attachment.ts'
import type { LookExtension, LookState } from '../render-graph/look.ts'

const roots = attachment<LookState, LookState>()
const rootLookState = (state: LookState) => roots.get(state) ?? state

export const uniqueLookStates = (states: Iterable<LookState>) => new Set(Array.from(states, rootLookState))

export function extendNodes(state: LookState, transform: NonNullable<LookExtension['nodes']>): LookState {
  const nodes: LookState['nodes'] = (owner, settings, passes, orthographic = false) =>
    transform(state.nodes(owner, settings, passes, orthographic), { owner, settings, passes, orthographic })
  const secondaryNodes: LookState['secondaryNodes'] = (owner, current, orthographic, active) => {
    const { look: settings, passes } = current()
    if (!state.secondaryNodes) return nodes(owner, settings, passes, orthographic)
    const base = state.secondaryNodes(owner, current, orthographic, active)
    return transform(base, { owner, settings, passes, orthographic })
  }
  const derived: LookState = Object.create(state, {
    nodes: { value: nodes },
    secondaryNodes: { value: secondaryNodes },
  })
  roots.set(derived, rootLookState(state))
  return derived
}
