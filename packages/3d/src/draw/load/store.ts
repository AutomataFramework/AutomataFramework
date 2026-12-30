import { type Renderer, type SimulationHost, rendererHost } from '@automataframework/core'
import type { Detail3D } from '../../built-scene/card.ts'
import type { Model } from '../../models/model.ts'
const key = Symbol()
type Models = {
  add?: (id: string, model: Model) => void
  cards?: (model: Detail3D, bytes: Uint8Array<ArrayBuffer>) => void
}
export function store(owner: Renderer | SimulationHost): Models {
  const host = ('shared' in owner ? rendererHost(owner) : owner) as SimulationHost & { [key]?: Models }
  return (host[key] ??= {})
}
