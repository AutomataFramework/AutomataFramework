import type { RenderType } from '@automataframework/core'
import { fitLater } from '../appearance/later/passes.ts'
import type { BuiltScene } from '../draw/list.ts'
import { attachment } from '../geometry/attachment.ts'
import { fit as fitPasses } from '../look-engine/fit/fit.ts'
import { lookPresets, type LookSettings, type Lighting, type PassSettings } from '../look/appearance-settings.ts'
import type { LookDefinition, LookExtension, LookState, ViewControls } from '../render-graph/look.ts'
import { extendState } from './state.ts'

export type { LoweredPass } from '../look/adapter.ts'
export type { LookDefinition, LookExtension, LookState, MaterialBinding, ViewControls } from '../render-graph/look.ts'

type RenderOwner = RenderType<'owner'>
type Fit = (gpu: RenderType<'gpu'>, passes: PassSettings, lighting: Lighting) => ReturnType<LookDefinition['fit']>
type Definition = {
  lightings: readonly Lighting[]
  fit: Fit
  scene?: BuiltScene
  load(owner: RenderOwner, view: ViewControls, scene: BuiltScene | null): Promise<LookState>
}
const definitions = attachment<LookDefinition, Definition>()
export const definitionOf = (look: LookDefinition) => definitions.get(look)
export function definePreset(
  preset: LookSettings,
  scene: BuiltScene | undefined,
  lightings: readonly Lighting[],
  open: Parameters<typeof defineLook3D>[3],
) {
  const definition = defineLook3D(preset.id, preset, scene, open, (gpu, passes, lighting) =>
    fitPasses(gpu, passes, lighting === 'physical' ? 'physical' : lighting === 'painted' ? 'painted' : 'retro'),
  )
  definitions.get(definition)!.lightings = lightings
  return definition
}

export function defineLook3D(
  name: string,
  start: LookSettings,
  scene: BuiltScene | undefined,
  open: (view: ViewControls, scene: BuiltScene | null, owner: RenderOwner) => Promise<LookState>,
  fit: Fit = fitLater,
  bind?: LookDefinition['material'],
): LookDefinition {
  const states = new WeakMap<RenderOwner, LookState>()
  const opening = new WeakMap<RenderOwner, Promise<LookState>>()
  let binding: typeof import('../material-draw/bind.ts').materialBinding | undefined
  const look: LookDefinition = {
    fit: (gpu, passes) => fit(gpu, passes, start.lighting),
    name,
    lighting: start.lighting,
    start,
    nodes(owner, settings, passes, orthographic) {
      const state = states.get(owner)
      if (!state) throw Error('Open ' + name + ' on this render owner first.')
      return state.nodes(owner, settings, passes, orthographic)
    },
    material(material, owner) {
      const state = states.get(owner)
      if (!binding || !state) throw Error('Open ' + name + ' on this render owner first.')
      return bind ? bind(material, owner) : binding(material, state.lighting ?? start.lighting, owner)
    },
  }
  definitions.set(look, {
    lightings: [start.lighting],
    fit,
    ...(scene && { scene }),
    load(owner, view, built) {
      const pending = opening.get(owner)
      if (pending) return pending
      const loading = Promise.all([open(view, built, owner), import('../material-draw/bind.ts')])
        .then(([state, materials]) => {
          binding = materials.materialBinding
          states.set(owner, state)
          return state
        })
        .finally(() => opening.delete(owner))
      opening.set(owner, loading)
      return loading
    },
  })
  return look
}

/**
 * Derive a look for main and secondary views, keeping the base look's scene and lighting.
 * @param base - Look whose passes, nodes and material bindings to build on.
 * @param options - Name and optional overrides for the derived look.
 * @example `extendLook(createLook(vintage), { name: 'sample', nodes: (nodes) => [...nodes, edge] })`
 */
export function extendLook(base: LookDefinition, options: LookExtension): LookDefinition {
  const record = definitionOf(base)
  const start = options.start ?? { ...base.start, id: options.name }
  const look = defineLook3D(
    options.name,
    start,
    record?.scene,
    async (view, built, owner) => {
      const state = record ? await record.load(owner, view, built) : { nodes: base.nodes.bind(base) }
      return extendState(state, options)
    },
    (gpu, passes, lighting) => {
      const result = record ? record.fit(gpu, passes, lighting) : base.fit(gpu, passes)
      return options.fit ? options.fit(gpu, passes, result) : result
    },
    (material, owner) => {
      const bound = base.material(material, owner)
      return options.material ? options.material(material, owner, bound) : bound
    },
  )
  if (!options.start && record) definitions.get(look)!.lightings = record.lightings
  return look
}

/** Create a simple 3D look with plain lighting.
 * @param name - Name used to select this look.
 * @param observe - Optional observer for the look.
 * @example `plainLook()`
 */
export function plainLook(name = 'plain', observe?: LookState['observe']): LookDefinition {
  const start = { ...lookPresets.vintage, lighting: 'plain', gridLines: 0, edges: name === 'automata' }
  return defineLook3D(name, start, undefined, async (_, scene) => {
    const { plainNodes, plainFigures } = await import('../render-graph/passes/plain.ts')
    return {
      figures: plainFigures,
      nodes: (owner, look, passes) =>
        plainNodes(owner, scene, name === 'automata', look.edges, passes.outlineSeams, look.outline),
      ...(observe && { observe }),
    }
  })
}
