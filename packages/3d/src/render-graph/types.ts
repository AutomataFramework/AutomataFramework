import type { FrameView, QualityLevel } from '@automataframework/core'
import type { RenderType } from '@automataframework/core'
type RenderOwner = RenderType<'owner'>
type RenderTexture = RenderType<'renderTexture'>
type ShaderNode = RenderType<'node'>
type Scene = RenderType<'scene'>
type Lighting = RenderType<'lighting'>
import type { DrawList } from '../draw/list.ts'
import type { CameraView } from '../figure-draw/frame.ts'

/** Supplies the camera, draw list and quality settings for a 3D frame. */
export type FrameView3D = FrameView & {
  /** Current render lines, or zero when the look has no grid. */
  readonly lines: number
  readonly camera: CameraView
  readonly draws: DrawList & { scene?: import('../scene/resolve.ts').ResolvedScene | undefined }
  readonly quality: QualityLevel
  readonly photo: boolean
  readonly fading: boolean
}
/** One step of a 3D frame. In `3d`. */
export type RenderNode = {
  readonly stencil?: import('../materials/material.ts').StencilState
  droppedLampPictures?(): readonly string[]
  droppedVolumes?(): readonly string[]
  readonly name: string
  readonly reads: readonly string[]
  readonly writes: readonly string[]
  /** Only needed when reads and writes do not decide the order. */
  readonly after?: readonly string[]
  readonly before?: readonly string[]
  when?(frame: FrameView3D): boolean
  readonly compute?: 'optional' | 'required'
  /** Runs once, when the graph is built. It gives each picture of `writes` as a TSL node, by name. */
  build(context: NodeContext): Readonly<Record<string, ShaderNode>>
  update?(frame: FrameView3D): void
  resize?(owner: RenderOwner, width: number, height: number): void
  shutdown?(): void
  destroy?(): void
}
/** What a node is built with. */
export type NodeContext = {
  readonly owner: RenderOwner
  /** A picture by name, as a TSL node: a target of the view, or what an earlier node writes. An unknown name is an error. */
  read(name: string): ShaderNode
  /** The same picture one frame ago. Only for a target with `history`. */
  previous(name: string): ShaderNode
  scene(pass: ScenePass): Readonly<Record<string, ShaderNode>>
  /** A step that only computes. WebGPU only. It runs before the pictures of its frame. */
  compute(step: ShaderNode): void
}
/** Defines a drawing pass within a scene. */
export type ScenePass = {
  readonly name: string
  /** A prepared scene for a look with its own materials. Otherwise the pass draws the frame batches. */
  readonly scene?: Scene
  readonly lighting?: Lighting
  readonly into?: RenderTexture
  /** null draws depth alone. */
  readonly colour?: string | null
  readonly depth?: string
  /** A shadow tile in pixels of the atlas. */
  readonly viewport?: readonly [number, number, number, number]
  /** Which draws of the frame take part. Left out, the solid and clear draws. */
  readonly draws?: 'solid' | 'clear' | 'shadow-casters' | 'late'
  /** Left out, the camera of the frame. A shadow cascade gives its own. */
  camera?(frame: FrameView3D): CameraView
  readonly outputs?: readonly string[]
  /** `clear` is the colour to start from. Without it the pass draws over what an earlier pass left in the same targets. */
  readonly clear?: readonly number[]
}
/** Runs and traces ordered render nodes and releases their resources. */
export type RenderGraph = {
  readonly names: readonly string[]
  run(frame: FrameView3D): void
  destroy(): void
  trace(): readonly NodeTrace[]
}
/** Reports work performed or skipped by a render node. */
export type NodeTrace = {
  /** Static casters submitted to rebuild a cached sun cascade this frame. */
  staticCasters?: number
  /** Number of atmosphere table pairs built in this frame. */
  skyRebuilds?: number
  /** Local fog volumes omitted by the active camera's budget, farthest first. */
  droppedVolumes?: readonly string[]
  /** Ranked spots drawn as plain cones after the sixteen pictured lamps. */
  droppedLampPictures?: readonly string[]
  /** Rest-space splat sorts and index bytes submitted during this frame. */
  splatSorts?: number
  splatOrderBytes?: number
  reason?: string
  unread?: readonly string[]
  node: string
  passes: number
  draws: number
  triangles: number
  cpuMilliseconds: number
  gpuMilliseconds: number | undefined
  skipped: boolean
}
