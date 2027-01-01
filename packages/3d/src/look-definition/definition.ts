import { fitLater } from '../appearance/later/passes.ts'
import { fit as fitPasses } from '../look-engine/fit/fit.ts'
import type { LookLamp, lampFrame } from '../light/lamps.ts'
import type { Light } from '../materials/light.ts'
import { attachment } from '../geometry/attachment.ts'
import type { QualityLevel, Vector3D } from '@automataframework/core'
import type { RenderType, ShaderModule } from '@automataframework/core'
type RenderOwner = RenderType<'owner'>
type ShaderChoice = RenderType<'choice'>
type ShaderSource = ShaderModule<RenderType<'node'>>
type GpuTexture = RenderType<'texture'>
import { lookPresets, type LookSettings, type Lighting, type PassSettings } from '../look/appearance-settings.ts'
import type { RenderNode, FrameView3D } from '../render-graph/types.ts'
import type { BuiltScene, FrameTargets } from '../draw/list.ts'
import type { FrameLook3D } from '../look/adapter.ts'
import type { Material } from '../materials/material.ts'
/** Pairs a material shader with its uniform data. */
export type MaterialBinding = {
  readonly shader: ShaderSource
  readonly choice: ShaderChoice
  readonly values: Float32Array
  readonly instanceUniforms: readonly string[]
  readonly textures: Readonly<Record<string, GpuTexture>>
  readonly solid: boolean
}
import type { LoweredPass } from '../look/adapter.ts'
export type { LoweredPass }
/** Defines a rendering look and how its passes adapt to device limits. */
export type LookDefinition = {
  fit(
    gpu: RenderType<'gpu'>,
    passes: PassSettings,
  ): { readonly passes: PassSettings; readonly lowered: readonly LoweredPass[] }
  readonly name: string
  readonly lighting: Lighting
  readonly start: LookSettings
  nodes(owner: RenderOwner, settings: LookSettings, passes: PassSettings, orthographic?: boolean): readonly RenderNode[]
  material(material: Material, owner: RenderOwner): MaterialBinding
}
type PlaceLamp3D = <Lamp extends { position3D: Vector3D }>(lamp: Lamp) => Lamp
export type ViewControls = {
  targets(): FrameTargets
  resize(width: number, height: number): void
  close(): void
  bytes(): number
}
export type LookState = {
  readonly lighting?: Lighting
  splatLod?(): import('../figure-draw/render/shared.ts').SplatLod3D
  sources?: readonly ShaderSource[]
  nodes: LookDefinition['nodes']
  secondaryNodes?(
    owner: RenderOwner,
    current: () => FrameLook3D,
    orthographic: boolean,
    active: boolean,
  ): readonly RenderNode[]
  configure?(frame: FrameLook3D): void
  environment?(light: import('../light/field.ts').LightField): void | Promise<void>
  filters?: readonly import('@automataframework/core').ScreenFilter[]
  prepare?(
    scene: BuiltScene | null,
    read: (path: string) => Promise<Blob>,
    manifest?: import('@automataframework/core').Manifest,
  ): Promise<void>
  lampFrame?: ReturnType<typeof lampFrame>
  stageLights?(lights: readonly Light[], cardLamps: readonly LookLamp[]): void
  prepareLights?(place: PlaceLamp3D): void
  contacts?(pools: readonly import('../draw/commands.ts').ContactPool[]): void
  activate?(level: QualityLevel, webgpu: boolean, now: () => number): void
  activeQuality?(): QualityLevel
  scale?(): number
  shutdown?(): void
  releaseScene?(): void
  destroy?(): void
  revision?(): number
  begin?(): void
  end?(gpu?: number): void
  observe?(frame: FrameView3D): void
}
type Fit = (gpu: RenderType<'gpu'>, passes: PassSettings, lighting: Lighting) => ReturnType<LookDefinition['fit']>
const definitions = attachment<
  LookDefinition,
  {
    lightings: readonly Lighting[]
    fit: Fit
    scene?: BuiltScene
    load(owner: RenderOwner, view: ViewControls, scene: BuiltScene | null): Promise<LookState>
  }
>()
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
  fit: Fit = (gpu, passes) => (passes.gpuParticles ? fitLater(gpu, passes) : { passes, lowered: [] }),
): LookDefinition {
  const states = new WeakMap<RenderOwner, LookState>()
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
      return binding(material, state.lighting ?? start.lighting, owner)
    },
  }
  definitions.set(look, {
    lightings: [start.lighting],
    fit,
    ...(scene && { scene }),
    async load(owner, view, built) {
      const [state, materials] = await Promise.all([open(view, built, owner), import('../material-draw/bind.ts')])
      binding = materials.materialBinding
      states.set(owner, state)
      return state
    },
  })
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
    const { plainNodes } = await import('../render-graph/passes/plain.ts')
    return {
      nodes: (owner, look, passes) => plainNodes(owner, scene, name === 'automata', look.edges, passes.outlineSeams),
      ...(observe && { observe }),
    }
  })
}
