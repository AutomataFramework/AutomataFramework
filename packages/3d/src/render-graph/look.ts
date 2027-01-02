import type { QualityLevel, RenderType, ShaderModule, Vector3D } from '@automataframework/core'
import type { BuiltScene, FrameTargets } from '../draw/list.ts'
import type { LookLamp, lampFrame } from '../light/lamps.ts'
import type { FrameLook3D, LoweredPass } from '../look/adapter.ts'
import type { Lighting, LookSettings, PassSettings } from '../look/appearance-settings.ts'
import type { Material } from '../materials/material.ts'
import type { FrameView3D, RenderNode } from './types.ts'

type RenderOwner = RenderType<'owner'>
type ShaderChoice = RenderType<'choice'>
type ShaderSource = ShaderModule<RenderType<'node'>>
type GpuTexture = RenderType<'texture'>

/** Pairs a material shader with its uniform data. */
export type MaterialBinding = {
  readonly shader: ShaderSource
  readonly choice: ShaderChoice
  readonly values: Float32Array
  readonly instanceUniforms: readonly string[]
  readonly textures: Readonly<Record<string, GpuTexture>>
  readonly solid: boolean
}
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
/** Overrides applied when deriving a look from an existing definition. */
export type LookExtension = {
  readonly name: string
  readonly start?: LookSettings
  fit?(
    gpu: RenderType<'gpu'>,
    passes: PassSettings,
    base: ReturnType<LookDefinition['fit']>,
  ): ReturnType<LookDefinition['fit']>
  nodes?(
    base: readonly RenderNode[],
    context: {
      readonly owner: RenderOwner
      readonly settings: LookSettings
      readonly passes: PassSettings
      readonly orthographic: boolean
    },
  ): readonly RenderNode[]
  /** Derive a uniquely named forward shader, or return the base to keep that figure kind unchanged. */
  figure?(kind: 'splat' | 'mesh', base: ShaderSource): ShaderSource
  material?(material: Material, owner: RenderOwner, base: MaterialBinding): MaterialBinding
}

type PlaceLamp3D = <Lamp extends { position3D: Vector3D }>(lamp: Lamp) => Lamp
export type ViewControls = {
  targets(): FrameTargets
  resize(width: number, height: number): void
  close(): void
  bytes(): number
}
export type FigureShaders = { readonly splat: ShaderSource; readonly mesh: ShaderSource }
export type LookState = {
  readonly figures?: FigureShaders
  readonly lighting?: Lighting
  splatLod?(): import('../figure-draw/render/shared.ts').SplatLod3D
  sources?: readonly ShaderModule<RenderType<'node'>>[]
  nodes(
    owner: RenderOwner,
    settings: LookSettings,
    passes: PassSettings,
    orthographic?: boolean,
    figures?: FigureShaders,
  ): readonly RenderNode[]
  secondaryNodes?(
    owner: RenderType<'owner'>,
    current: () => FrameLook3D,
    orthographic: boolean,
    active: boolean,
    figures?: FigureShaders,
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
  stageLights?(lights: readonly import('../materials/light.ts').Light[], cardLamps: readonly LookLamp[]): void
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
