import { type Renderer, type SimulationHost, rendererHost } from '@automataframework/core'
import type { Detail3D } from '../built-scene/card.ts'
import type { Model } from '../models/model.ts'
const key = Symbol()
type Models = {
  add?: (id: string, model: Model) => void
  cards?: (model: Detail3D, bytes: Uint8Array<ArrayBuffer>) => void
}
export function store(owner: Renderer | SimulationHost): Models {
  const host = ('shared' in owner ? rendererHost(owner) : owner) as SimulationHost & { [key]?: Models }
  return (host[key] ??= {})
}
/**
 * Registers an impostor atlas for a model.
 * @param owner - Renderer or simulation host that owns the resources.
 * @param model - Detail definition for the model.
 * @param atlas - Image containing the impostor views.
 */
export async function addImpostor(owner: Renderer | SimulationHost, model: Detail3D, atlas: Blob) {
  const { cards } = store(owner)
  if (!cards) throw Error('Open the 3D stage before adding an impostor.')
  const bitmap = await createImageBitmap(atlas, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  try {
    if (bitmap.width !== 512 || bitmap.height !== 512) throw Error('Supply a 512 by 512 impostor atlas.')
    const context = new OffscreenCanvas(512, 512).getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    cards(model, new Uint8Array(context.getImageData(0, 0, 512, 512).data.buffer))
  } finally {
    bitmap.close()
  }
}
/**
 * Registers a model under an asset ID.
 * @param owner - Renderer or simulation host that owns the resources.
 * @param id - Lookup key for draws.
 * @param model - Decoded model to register.
 */
export function addModel(owner: Renderer | SimulationHost, id: string, model: Model) {
  const { add } = store(owner)
  if (!add) throw new Error('Open the 3D stage before adding a model.')
  add(id, model)
}
