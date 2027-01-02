import type { QualityLevel, RenderType, ShaderModule, Vector3D } from '@automataframework/core'
import type { BuiltScene, FrameTargets } from '../draw/list.ts'
import type { LookLamp, lampFrame } from '../light/lamps.ts'
import type { LookDefinition, LookExtension } from '../look-definition/definition.ts'
import type { FrameView3D, RenderNode } from '../render-graph/types.ts'
import type { FrameLook3D } from './adapter.ts'
import type { Lighting } from './appearance-settings.ts'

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
  sources?: readonly ShaderModule<RenderType<'node'>>[]
  nodes: LookDefinition['nodes']
  secondaryNodes?(
    owner: RenderType<'owner'>,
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

const roots = new WeakMap<LookState, LookState>()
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
