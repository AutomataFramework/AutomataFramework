import {
  pipelineEntry,
  type DrawState,
  type InputValue,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch } from '../../geometry/batches.ts'
import { hasPass, type Material } from '../../materials/material.ts'
import { bindOverlay, passSource } from '../../shaders/material/pass.ts'
import { materialChain, passOf, type Library } from './chain.ts'

type PipelineEntry = ReturnType<typeof pipelineEntry>

const states = attachment<Material, DrawState>()
function stateFor(material: Material): DrawState {
  const cached = states.get(material)
  if (cached) return cached
  const { faces, depth, stencil } = material
  const cull = faces === 'both' ? 'none' : faces === 'back' ? 'front' : 'back'
  const state: DrawState = {
    cull,
    ...(material.overlay && { blend: material.overlay.blend }),
    ...(stencil && { stencil }),
    ...(depth && { depth: { test: depth.test === 'nearer' || depth.test, write: depth.write } }),
  }
  states.set(material, state)
  return state
}

export function bindPass(
  batch: Batch | undefined,
  source: ShaderSource,
  features: string[],
  inputs: Record<string, InputValue>,
): { source: ShaderSource; passOrder?: number | undefined; passState?: DrawState; castsShadow?: boolean } {
  const pass = batch && passOf.get(batch)
  if (!pass) return { source }
  const { material, custom } = pass.entry
  Object.assign(inputs, pass.inputs)
  if (material.overlay && source.features.includes('PASS_COLOUR'))
    bindOverlay(material, features, inputs, batch?.instanceUniforms)
  if (material.grow && source.features.includes('GROW')) {
    features.push('GROW')
    inputs.grow = material.grow
  }
  return {
    source: passSource(source, custom?.source),
    passState: stateFor(material),
    passOrder: pass.order,
    ...(pass.linked && { castsShadow: false }),
  }
}

export function passPipelines(
  owner: RenderOwner,
  library: Library | undefined,
  sources: readonly ShaderSource[],
  builtin: readonly PipelineEntry[],
) {
  const source = sources.find((item) => item.name === 'forward mesh')
  if (!library || !source) return []
  const entries = []
  for (const first of library.values()) {
    const { material } = first
    if (!material.nextPass && !hasPass(material)) continue
    for (const { material: file, custom } of materialChain(library, first, 3).chain) {
      const shader = passSource(source, custom?.source)
      owner.programs.add([shader])
      for (const entry of builtin) {
        const flags = entry.choice?.features ?? []
        if (entry.source !== source.name || flags.includes('DEPTH_ONLY')) continue
        const features = [...flags]
        if (file.overlay) bindOverlay(file, features)
        if (file.grow) features.push('GROW')
        if (file.shading === 'unlit') features.push('UNLIT')
        const choice = { ...entry.choice, features }
        entries.push(pipelineEntry(shader, { ...entry, choice, state: stateFor(file) }))
      }
    }
  }
  return entries
}
