import type { BufferAttribute, Node, NodeMaterial, RenderTarget, Texture, WebGPURenderer } from 'three/webgpu'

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
export type RenderOwnerOptions = {
  /** A test, or a player's own setting, asks for WebGL2. Left out, WebGPU is used where the browser has it. */
  readonly api?: 'webgl2'
}
export type RenderOwner = {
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
   * other one takes the output with its name. Equal pictures give the same target.
   */
  target(colours: readonly [GpuTexture, ...GpuTexture[]], depth?: GpuTexture): RenderTarget
  /**
   * Reads a picture back, top row first on both backends. A depth picture comes as three bytes and 255 for each
   * pixel, which `unpackDepth` turns into numbers. A float picture comes as the bytes of its numbers.
   */
  read(texture: GpuTexture): Promise<Uint8Array>
  bytes(): { textures: number; buffers: number }
  /** The run is over. The renderer and the loaded pictures and buffers stay for the next run on the canvas. */
  shutdown(): void
  /** The last use of the canvas. It cannot be opened again. Every call gives the same promise. */
  destroy(): Promise<void>
}

export type TextureFormat =
  'rgba8unorm' | 'rgba16float' | 'rg16float' | 'rgba32float' | 'depth24plus' | 'depth32float' | 'depth24plus-stencil8'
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
export type GpuNumbers = Exclude<ArrayBufferView<ArrayBuffer>, DataView>
export type GpuTexture = {
  readonly name: string
  readonly description: TextureDescription
  readonly bytes: number
  /** The texture of `three`, for a TSL function to sample. */
  readonly texture: Texture
  write(pixels: GpuNumbers | ImageBitmap, place?: { layer?: number; mipLevel?: number }): void
  destroy(): void
}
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
      storage?: boolean
    },
  ): void
  get(name: string): GpuTexture
  hasHistory(name: string): boolean
  /** Undefined in the first frame, after a resize and after a camera cut. */
  previous(name: string): GpuTexture | undefined
  /** Forgets every earlier frame. */
  forget(): void
  resize(width: number, height: number): void
  destroy(): void
}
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
export type ShaderParameter = {
  readonly name: string
  readonly type: 'u32' | 'i32' | 'f32' | 'bool'
  readonly default: number | boolean
}
/** What a program reads while it draws, by name. */
export type ShaderInput = {
  readonly name: string
  /** `depth` is a picture in a depth format, which a shader reads as one number. */
  readonly type: 'f32' | 'vec2' | 'vec3' | 'vec4' | 'mat4' | 'texture' | 'depth'
  /** Makes it an array of this many, such as the bone rows of a skin. */
  readonly length?: number
  /** Read only when this feature is chosen, so a thing without a skin gives no bones. */
  readonly feature?: string
}
export type ShaderSource = {
  readonly name: string
  readonly features: readonly string[]
  readonly parameters: readonly ShaderParameter[]
  readonly inputs: readonly ShaderInput[]
  /** Builds the nodes of one program for one choice. */
  build(context: ShaderContext): ShaderResult
}
export type ShaderContext = {
  readonly choice: Required<ShaderChoice>
  /** The node of a declared input. */
  input(name: string): ShaderNode
}
/** What a program gives. A full-screen step gives `colour` alone. */
export type ShaderResult = {
  /** Where a vertex goes. Left out, the library's own projection. */
  readonly position?: ShaderNode
  readonly colour: ShaderNode
  /** Extra outputs by the name of their target. */
  readonly outputs?: Readonly<Record<string, ShaderNode>>
  /** Left out, the depth of the triangle. */
  readonly depth?: ShaderNode
}
export type ShaderChoice = {
  readonly features?: readonly string[]
  readonly parameters?: Readonly<Record<string, number | boolean>>
}
/** How a program writes its result. Part of the program key. */
export type DrawState = {
  /** `none` when left out. */
  readonly blend?: 'none' | 'over' | 'premultiplied' | 'add'
  /** The side that is not drawn. `none` when left out. */
  readonly cull?: 'none' | 'back' | 'front'
  /** Left out, it tests, and writes when the program does not blend. */
  readonly depth?: { readonly test: boolean; readonly write: boolean }
}
export type ShaderProgram = {
  readonly name: string
  /** The source name, the sorted features, the sorted parameters and the draw state. It names the material. */
  readonly key: string
  /** What this choice reads. A thing that it draws gives each one. */
  readonly inputs: readonly ShaderInput[]
  readonly material: NodeMaterial
  readonly ready: boolean
  /** Set when a pipeline of this program did not build, with any targets and any geometry. It stays set. */
  readonly error: string | undefined
}
/** One program as the cache knows it. Plain data, so a list of them is a file. */
export type PipelineEntry = {
  /** The pipeline key: the program key, the target formats and the kind of geometry. */
  readonly id: string
  /** The name of a `ShaderSource`. */
  readonly source: string
  readonly choice?: ShaderChoice
  readonly state?: DrawState
  readonly targets: readonly TextureFormat[]
  readonly geometry: GeometryKind
}
export type GeometryKind = 'screen' | 'sprite2D' | 'card' | 'mesh' | 'skinned' | 'splat' | 'skinnedSplat'
export type ProgramManager = {
  /** Makes shader modules known by name, so an entry can name them. */
  add(sources: readonly ShaderSource[]): void
  /** Gives the handle of a program at once. Nothing is built here, so no build error is thrown. */
  program(source: ShaderSource, choice?: ShaderChoice, state?: DrawState): ShaderProgram
  /** Builds one entry with its targets and its geometry, and throws the error that the library reported. */
  build(entry: PipelineEntry): Promise<ShaderProgram>
  /** Every pipeline that was built since the start, in the order of first use. */
  seen(): readonly PipelineEntry[]
  /** How many pipelines `seen` gives. */
  readonly count: number
  /** The shader text that the library wrote for a pipeline: WGSL on WebGPU and GLSL on WebGL2. */
  text(id: string): { readonly vertex: string; readonly fragment: string } | undefined
  shutdown(): void
  destroy(): void
}
