import { attachment } from '../geometry/attachment.ts'
import type { LookExtension, LookState } from '../render-graph/look.ts'

const roots = attachment<LookState, LookState>()
const rootLookState = (state: LookState) => roots.get(state) ?? state

export const uniqueLookStates = (states: Iterable<LookState>) => new Set(Array.from(states, rootLookState))

export function extendState(state: LookState, { nodes: transform, figure }: LookExtension): LookState {
  if (!transform && !figure) return state
  const figures = figure &&
    state.figures && {
      splat: figure('splat', state.figures.splat),
      mesh: figure('mesh', state.figures.mesh),
    }
  const nodes: LookState['nodes'] = (owner, settings, passes, orthographic = false, shaders = figures) => {
    const base = state.nodes(owner, settings, passes, orthographic, shaders)
    return transform ? transform(base, { owner, settings, passes, orthographic }) : base
  }
  const secondaryNodes: LookState['secondaryNodes'] = (owner, current, orthographic, active, shaders = figures) => {
    const { look: settings, passes } = current()
    if (!state.secondaryNodes) return nodes(owner, settings, passes, orthographic, shaders)
    const base = state.secondaryNodes(owner, current, orthographic, active, shaders)
    return transform ? transform(base, { owner, settings, passes, orthographic }) : base
  }
  const derived: LookState = Object.create(state, {
    ...(figures && {
      figures: { value: figures },
      sources: { get: () => [...new Set([...(state.sources ?? []), figures.splat, figures.mesh])] },
    }),
    nodes: { value: nodes },
    secondaryNodes: { value: secondaryNodes },
  })
  roots.set(derived, rootLookState(state))
  return derived
}
