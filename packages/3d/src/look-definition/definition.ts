import { attachment } from '../geometry/attachment.ts'
import type { QualityLevel, Vector3D } from '@automataframework/core'
import type { RenderType, ShaderModule } from '@automataframework/core'
type RenderOwner = RenderType<'owner'>
type ShaderChoice = RenderType<'choice'>
type ShaderSource = ShaderModule<RenderType<'node'>>
type GpuTexture = RenderType<'texture'>
import {
  lookPresets3D,
  type LookSettings3D,
  type Lighting3D,
  type PassSettings3D,
} from '../look/appearance-settings.ts'
import type { RenderNode3D, FrameView3D } from '../render-graph/types.ts'
import type { BuiltScene3D, FrameTargets3D } from '../draw/list.ts'
import type { FrameLook3D } from '../look/adapter.ts'
import type { Material3D } from '../materials/material.ts'
export type MaterialBinding3D = {
  readonly shader: ShaderSource
  readonly choice: ShaderChoice
  readonly values: Float32Array
  readonly instanceUniforms: readonly string[]
  readonly textures: Readonly<Record<string, GpuTexture>>
  readonly solid: boolean
}
export type LoweredPass3D = {
  readonly pass: keyof PassSettings3D | 'lighting' | (string & {})
  readonly from: number | boolean | string
  readonly to: number | boolean | string
  readonly reason: string
}
export type LookDefinition3D = {
  fit(
    gpu: RenderType<'gpu'>,
    passes: PassSettings3D,
  ): { readonly passes: PassSettings3D; readonly lowered: readonly LoweredPass3D[] }
  readonly name: string
  readonly lighting: Lighting3D
  readonly start: LookSettings3D
  nodes(
    owner: RenderOwner,
    settings: LookSettings3D,
    passes: PassSettings3D,
    orthographic?: boolean,
  ): readonly RenderNode3D[]
  material(material: Material3D, owner: RenderOwner): MaterialBinding3D
}
export type PlaceLamp3D = <Lamp extends { position3D: Vector3D }>(lamp: Lamp) => Lamp
export type ViewControls = {
  targets(): FrameTargets3D
  resize(width: number, height: number): void
  close(): void
  bytes(): number
}
export type LookState = {
  sources?: readonly ShaderSource[]
  nodes: LookDefinition3D['nodes']
  configure?(frame: FrameLook3D): void
  environment?(light: import('../light/field.ts').LightField3D): void | Promise<void>
  prepare?(scene: BuiltScene3D | null): Promise<void>
  stageLights?(lights: readonly import('../materials/light.ts').Light3D[]): void
  prepareLights?(place: PlaceLamp3D): void
  contacts?(pools: readonly import('../draw/commands.ts').ContactPool3D[]): void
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
const definitions = attachment<
  LookDefinition3D,
  { scene?: BuiltScene3D; load(owner: RenderOwner, view: ViewControls, scene: BuiltScene3D | null): Promise<LookState> }
>()
export const definitionOf = (look: LookDefinition3D) => definitions.get(look)
export function defineLook3D(
  name: string,
  start: LookSettings3D,
  scene: BuiltScene3D | undefined,
  open: (view: ViewControls, scene: BuiltScene3D | null) => Promise<LookState>,
  fit: LookDefinition3D['fit'] = (_, passes) => ({ passes, lowered: [] }),
): LookDefinition3D {
  const states = new WeakMap<RenderOwner, LookState>()
  let binding: typeof import('../material-draw/bind.ts').materialBinding | undefined
  const look: LookDefinition3D = {
    fit,
    name,
    lighting: start.lighting,
    start,
    nodes(owner, settings, passes, orthographic) {
      const state = states.get(owner)
      if (!state) throw Error('Open ' + name + ' on this render owner first.')
      return state.nodes(owner, settings, passes, orthographic)
    },
    material(material, owner) {
      if (!binding || !states.has(owner)) throw Error('Open ' + name + ' on this render owner first.')
      return binding(material, start.lighting === 'physical', owner)
    },
  }
  definitions.set(look, {
    ...(scene && { scene }),
    async load(owner, view, built) {
      const [state, materials] = await Promise.all([open(view, built), import('../material-draw/bind.ts')])
      binding = materials.materialBinding
      states.set(owner, state)
      return state
    },
  })
  return look
}
export function plainLook3D(name = 'plain', observe?: LookState['observe']): LookDefinition3D {
  const start = { ...lookPresets3D.vintage, lighting: 'plain', gridLines: 0 }
  return defineLook3D(name, start, undefined, async (_, scene) => {
    const { plainNodes } = await import('../render-graph/plain.ts')
    return { nodes: (owner) => plainNodes(owner, scene, name === 'automata'), ...(observe && { observe }) }
  })
}
