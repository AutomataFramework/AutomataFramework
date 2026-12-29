import type {
  GlobalUniformType,
  DrawState,
  PipelineEntry,
  PipelineManifest,
  ShaderChoice,
  TextureFormat,
} from '../../pipelines/types.ts'
export type {
  GlobalUniformType,
  StencilTest,
  StencilChange,
  StencilCompare,
  DrawState,
  GeometryKind,
  PipelineEntry,
  PipelineManifest,
  ShaderChoice,
  TextureFormat,
} from '../../pipelines/types.ts'
import type { BufferAttribute, Node, NodeMaterial, RenderTarget, Texture, WebGPURenderer } from 'three/webgpu'

/** Describes the active graphics device and backend. */
export type GpuInfo = {
  readonly api: 'webgpu' | 'webgl2'
  readonly name: string
  readonly limits: {
    readonly maxTextureSize: number
    readonly maxColourTargets: number
    readonly storageBuffers: number
  }
  readonly features: ReadonlySet<string>
}
/** Configures creation of rendering resources. */
export type RenderOwnerOptions = {
  /** A test, or a player's own setting, asks for WebGL2. Left out, WebGPU is used where the browser has it. */
  readonly api?: 'webgl2'
}
/** Provides access to shader values shared across programs. */
export type GlobalUniforms = {
  readonly names: readonly string[]
  declare(name: string, type: GlobalUniformType): void
  set(name: string, value: number | readonly number[]): void
  node(name: string): ShaderNode
}
/** Owns rendering resources and their lifetime. */
export type RenderOwner = {
  readonly globalUniforms: GlobalUniforms
  readonly gpu: GpuInfo
  /** The `WebGPURenderer` of `three` itself, for a node that needs what this type does not offer. */
  readonly renderer: WebGPURenderer
  readonly programs: ProgramManager
  readonly targets: TargetSet
  /** `itemSize` is how many numbers one vertex, instance or element has. 1 when left out. */
  buffer(name: string, use: GpuBuffer['use'], data: GpuNumbers, itemSize?: number): GpuBuffer
  texture(name: string, description: TextureDescription): GpuTexture
  renderTexture(name: string, description: RenderTextureDescription): RenderTexture
  /**
   * Joins pictures into the one target that a pass draws into. The first takes the colour of a program, and each
   * other one takes the output with its name. Pass [] for depth alone. Equal pictures give the same target.
   */
  target(colours: readonly GpuTexture[], depth?: GpuTexture): RenderTarget
  /**
   * Reads a picture back, top row first on both backends. A depth picture comes as three bytes and 255 for each
   * pixel, which `unpackDepth` turns into numbers. A float picture comes as the bytes of its numbers.
   */
  read(texture: GpuTexture, pixel?: { x: number; y: number }): Promise<Uint8Array>
  bytes(): { textures: number; buffers: number }
  /** The run is over. The renderer and the loaded pictures and buffers stay for the next run on the canvas. */
  shutdown(): void
  /** The last use of the canvas. It cannot be opened again. Every call gives the same promise. */
  destroy(): Promise<void>
}

/** Specifies the data and layout of a texture. */
export type TextureDescription = {
  readonly width: number
  readonly height: number
  readonly format: TextureFormat
  /** The layers of a cube are +x, -x, +y, -y, +z and -z. `three` mirrors x when it samples one that was written. */
  readonly shape?: 'flat' | 'cube' | 'array'
  /** For `array`. A cube always has 6. */
  readonly layers?: number
  /** 1 when left out. */
  readonly mipLevels?: number
  readonly use: readonly ('read' | 'target' | 'storage' | 'copy')[]
  readonly filter?: 'linear' | 'nearest'
  readonly wrap?: 'clamp' | 'repeat'
  readonly wrapS?: 'clamp' | 'repeat'
  readonly wrapT?: 'clamp' | 'repeat'
}
/** Represents a typed array of numeric GPU data. */
export type GpuNumbers = Exclude<ArrayBufferView<ArrayBuffer>, DataView>
/** Represents a texture allocated for GPU use. */
export type GpuTexture = {
  readonly name: string
  readonly description: TextureDescription
  readonly bytes: number
  /** The texture of `three`, for a TSL function to sample. */
  readonly texture: Texture
  write(pixels: GpuNumbers | ImageBitmap, place?: { layer?: number; mipLevel?: number }): void
  destroy(): void
}
/** Represents a buffer allocated for GPU use. */
export type GpuBuffer = {
  readonly name: string
  readonly use: 'vertex' | 'index' | 'instance' | 'storage'
  readonly bytes: number
  /** The attribute of `three`, for a geometry to use. */
  readonly attribute: BufferAttribute
  write(data: GpuNumbers, atByte?: number): void
  destroy(): void
}
/** The pictures of one view, by name. All follow its size. */
export type TargetSet = {
  readonly width: number
  readonly height: number
  /** `scale` is a share of the view's size. `history` also keeps the picture of the frame before. */
  add(
    name: string,
    options: {
      format: TextureFormat
      scale?: number
      size?: { width: number; height: number }
      filter?: 'nearest' | 'linear'
      history?: boolean
      /** The view clock keeps auxiliary draws from advancing an effect twice. */
      frame?: () => number
      storage?: boolean
    },
  ): void
  get(name: string): GpuTexture
  stencil(name: string, enabled: boolean): void
  hasHistory(name: string): boolean
  /** Undefined in the first frame, after a resize and after a camera cut. */
  previous(name: string): GpuTexture | undefined
  /** Forgets every earlier frame. */
  forget(): void
  resize(width: number, height: number): void
  destroy(): void
}
/** Describes a texture that receives rendered output. */
export type RenderTextureDescription = {
  readonly width: number
  readonly height: number
  readonly colour: 'rgba8unorm' | 'rgba16float'
  readonly depth?: boolean
  readonly owner?: boolean
}
/** An off-screen target: a mirror, a security screen, a portrait, an editor thumbnail. */
export type RenderTexture = {
  readonly name: string
  readonly width: number
  readonly height: number
  readonly texture: GpuTexture
  /** The target of `three` that holds the colour, the depth and the `owner` picture, to draw into. */
  readonly target: RenderTarget
  read(): Promise<Uint8Array>
  destroy(): void
}

/** A node of TSL. */
export type ShaderNode = Node
import type {
  ShaderInput,
  ShaderModule,
  ShaderContext as Context,
  ShaderResult as Result,
} from '../../pipelines/shader.ts'
export type { ShaderInput, ShaderParameter } from '../../pipelines/shader.ts'
/** Defines a shader's inputs, features and implementation. */
export type ShaderSource = ShaderModule<ShaderNode>
/** Supplies resources to a shader builder. */
export type ShaderContext = Context<ShaderNode>
/** Returns a shader node or compilation problems. */
export type ShaderResult = Result<ShaderNode>
/** Represents a prepared shader program. */
export type ShaderProgram = {
  readonly name: string
  /** The source name, the sorted features, the sorted parameters and the draw state. It names the material. */
  readonly key: string
  /** What this choice reads. A thing that it draws gives each one. */
  readonly inputs: readonly ShaderInput[]
  readonly instanceUniforms: NonNullable<ShaderSource['instanceUniforms']>
  readonly material: NodeMaterial
  readonly ready: boolean
  /** Set when a pipeline of this program did not build, with any targets and any geometry. It stays set. */
  readonly error: string | undefined
}
/** Registers and retrieves programs for rendering. */
export type ProgramManager = {
  /** Makes shader modules known by name, so an entry can name them. */
  add(sources: readonly ShaderSource[]): void
  /** Gives the handle of a program at once. Nothing is built here, so no build error is thrown. */
  program(source: ShaderSource, choice?: ShaderChoice, state?: DrawState): ShaderProgram
  /** Builds one entry with its targets and its geometry, and throws the error that the library reported. */
  build(entry: PipelineEntry): Promise<ShaderProgram>
  /** Builds known entries between frames. Progress includes skipped hints, the returned count excludes them. */
  warmPipelines(manifest: PipelineManifest, progress?: (fraction: number) => void): Promise<number>
  /** Every pipeline that was built since the start, in the order of first use. */
  seen(): readonly PipelineEntry[]
  /** How many pipelines `seen` gives. */
  readonly count: number
  /** The shader text that the library wrote for a pipeline: WGSL on WebGPU and GLSL on WebGL2. */
  text(id: string): { readonly vertex: string; readonly fragment: string } | undefined
  shutdown(): void
  destroy(): void
}

declare module '../../pipelines/shader.ts' {
  interface RenderTypes {
    gpu: GpuInfo
    owner: RenderOwner
    bufferAttribute: GpuBuffer['attribute']
    texture: GpuTexture
    renderTexture: RenderTexture
    node: ShaderNode
    scene: import('three/webgpu').Scene
    lighting: import('three/webgpu').Lighting
  }
}
