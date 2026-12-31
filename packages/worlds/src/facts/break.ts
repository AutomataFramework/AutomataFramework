import { hostOf, sharedAtom, type EffectKey, type Simulation } from '@automataframework/core'

export const broken = sharedAtom('worlds:broken', [] as string[])
const removeBody = Symbol.for('@automataframework/physics/removePiece')

export function breakPiece3D(simulation: Simulation, piece: string, breaks: EffectKey<string>) {
  const store = simulation.shared(broken)
  const facts = store.get()
  if (facts.includes(piece)) return
  const remove = hostOf(simulation.state).parts.get(removeBody) as ((id: string) => void) | undefined
  remove?.(piece)
  store.set([...facts, piece])
  simulation.emit(breaks, piece)
}
