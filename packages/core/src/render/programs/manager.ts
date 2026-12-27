import { NodeMaterial } from 'three/webgpu'
import type { BufferGeometry, DepthTexture, Material, Texture, WebGPURenderer } from 'three/webgpu'
import { failureLog, failureText, type Pipeline } from '../failures/log.ts'
import { formatOf } from '../pictures/formats.ts'
import { hiddenCompiler } from './compiler.ts'
import { UnknownShaderName, warm } from './warm.ts'
import { listen } from '../failures/lines.ts'
import { applyInputs, completeChoice, completeState, makeProgram, programKey } from './program.ts'
import { ownerOf, ownerOutput } from '../shaders/owner.ts'
import type {
  DrawState,
  GeometryKind,
  GpuInfo,
  PipelineEntry,
  ProgramManager,
  ShaderChoice,
  ShaderProgram,
  ShaderSource,
  TextureFormat,
} from '../contract/types.ts'

type Program = {
  readonly handle: ShaderProgram
  sourceError?: string
  reportedError?: string
  readonly entry: Pick<PipelineEntry, 'source'> & {
    choice: Required<ShaderChoice>
    state: ReturnType<typeof completeState>
  }
  readonly inputs: ReturnType<typeof makeProgram>['inputs']
  /** The names of the extra outputs, in the order of their targets. */
  readonly outputs: readonly string[]
  built: boolean
}
type Asked = {
  pipeline: Pipeline
  program: Program
  entry: PipelineEntry
  vertex: string
  fragment: string
  built: boolean
}

const pipelineKey = (program: string, targets: readonly TextureFormat[], geometry: string) =>
  [program, targets.join(' + ') || 'canvas', geometry].join(' | ')

/**
 * Names one program with its targets and its geometry, as `seen` gives it and `build` takes it.
 * @param source - Shader definition for the pipeline.
 */
export function pipelineEntry(
  source: ShaderSource,
  { choice, state, targets, geometry }: Omit<PipelineEntry, 'id' | 'source'>,
): PipelineEntry {
  const program = programKey(source.name, completeChoice(source, choice), completeState(state))
  return {
    id: pipelineKey(program, targets, geometry),
    source: source.name,
    ...(choice && { choice }),
    ...(state && { state }),
    targets,
    geometry,
  }
}

/** The parts of a drawn thing in the library that hold what it built. No public call gives them. */
type LibraryDraw = {
  material: Material
  geometry: BufferGeometry
  context: { textures: readonly Texture[] | null; depthTexture: DepthTexture | null }
}
type LibraryNodes = {
  getForRender(draw: LibraryDraw, ...rest: unknown[]): { vertexShader: string; fragmentShader: string }
}

export function programManager(
  renderer: WebGPURenderer,
  api: GpuInfo['api'],
  globals: import('../contract/types.ts').GlobalUniforms['node'],
): ProgramManager {
  const sources = new Map<string, ShaderSource>()
  const programs = new Map<string, Program>()
  const byMaterial = new WeakMap<Material, Program>()
  const pipelines = new Map<string, Asked>()
  // oxlint-disable-next-line no-console -- a broken shader in a draw has no caller to throw to
  const failures = failureLog((text) => console.error(text))
  const owner = ownerOutput()
  renderer.setMRT(owner.output)

  function know(source: ShaderSource) {
    const held = sources.get(source.name)
    if (held && held !== source) throw Error(`Two shaders are named "${source.name}".`)
    sources.set(source.name, source)
  }
  function find(source: ShaderSource, choice?: ShaderChoice, state?: DrawState, preparing = false): Program {
    know(source)
    const entry = { source: source.name, choice: completeChoice(source, choice), state: completeState(state) }
    const key = programKey(source.name, entry.choice, entry.state)
    const held = programs.get(key)
    if (held) return held
    let result: Pick<Program, 'inputs' | 'outputs'> & { material: NodeMaterial }
    let buildError: string | undefined
    try {
      result = makeProgram(source, entry.choice, entry.state, globals, key)
    } catch (error) {
      if (!preparing) throw error
      // A module can throw before Three receives a node. Keep its failed handle for the fallback.
      buildError = `The shader "${source.name}" did not build on ${api}. ${String(error)}`
      result = { material: new NodeMaterial(), inputs: new Map(), outputs: [] }
    }
    const { material, inputs, outputs } = result
    const program: Program = {
      entry,
      ...(buildError && { sourceError: buildError }),
      inputs,
      outputs,
      built: false,
      handle: {
        name: source.name,
        key,
        instanceUniforms: source.instanceUniforms ?? [],
        inputs: source.inputs.filter(({ name }) => inputs.has(name)),
        material,
        get ready() {
          return program.built && !failures.ofProgram(key)
        },
        get error() {
          if (program.sourceError) return program.sourceError
          if (program.reportedError) return program.reportedError
          const failure = failures.ofProgram(key)
          return failure && failureText(failure)
        },
      },
    }
    programs.set(key, program)
    byMaterial.set(material, program)
    return program
  }

  function ask(program: Program, targets: readonly TextureFormat[], geometry: GeometryKind): Asked {
    const { key } = program.handle
    const id = pipelineKey(key, targets, geometry)
    const { source, choice, state } = program.entry
    const parameters = Object.entries(choice.parameters).map(([name, value]) => `${name} ${value}`)
    const asked = pipelines.get(id) ?? {
      program,
      entry: { id, ...program.entry, targets, geometry },
      vertex: '',
      fragment: '',
      built: false,
      pipeline: {
        id,
        program: key,
        state: [JSON.stringify(state), ...targets, geometry].join(' '),
        about: `The shader "${source}" did not build on ${api}. Choice: ${[...choice.features, ...parameters].join(', ') || 'none'}. Targets: ${targets.join(', ') || 'the canvas'}. Geometry: ${geometry}.`,
      },
    }
    pipelines.set(id, asked)
    failures.ask(asked.pipeline)
    return asked
  }

  /** Set while anything is drawn, with the pipeline that the draw asked for. */
  let drawing: { asked?: Asked } | undefined
  let writing: Asked | undefined
  /** The entry that `build` waits for. */
  let open: { asked: Asked; stop(): void } | undefined
  /** What the draws since the last frame started asked for. Their success is known when the next frame starts. */
  const drawn = new Set<Asked>()
  let lastFrame = -1

  function closeFrame() {
    for (const asked of drawn) if (!failures.recall(asked.pipeline)) asked.built = asked.program.built = true
    drawn.clear()
    failures.close()
  }
  const { _nodes: nodes } = renderer as unknown as { _nodes: LibraryNodes }
  const write = nodes.getForRender.bind(nodes)
  nodes.getForRender = (draw, ...rest) => {
    const program = byMaterial.get(draw.material)
    if (!program) return write(draw, ...rest)
    const { textures, depthTexture } = draw.context
    const targets = [...(textures ?? []), ...(depthTexture ? [depthTexture] : [])].map((texture) => formatOf(texture))
    const asked = ask(
      program,
      targets.filter((format) => format !== undefined),
      draw.geometry.name as GeometryKind,
    )
    if (drawing) {
      drawing.asked = asked
      drawn.add(asked)
    }
    writing = asked
    try {
      const text = write(draw, ...rest)
      asked.vertex = text.vertexShader
      asked.fragment = text.fragmentShader
      asked.pipeline.text = asked.vertex + '\n' + asked.fragment
      return text
    } finally {
      writing = undefined
    }
  }
  renderer.setRenderObjectFunction((object, scene, camera, geometry, material, ...rest) => {
    if (renderer.info.frame !== lastFrame) {
      lastFrame = renderer.info.frame
      closeFrame()
    }
    const program = byMaterial.get(material)
    if (program?.sourceError || (program && failures.ofProgram(program.handle.key))) return
    owner.id.value = ownerOf(object)
    if (program) applyInputs(object, program.handle.key, program.inputs)
    drawing = {}
    try {
      renderer.renderObject(object, scene, camera, geometry, material, ...rest)
    } finally {
      drawing = undefined
    }
  })

  const stopListening = listen(renderer, {
    owns(materialId) {
      if (materialId === undefined) return writing !== undefined
      return [...programs.values()].some(({ handle }) => handle.material.id === materialId)
    },
    line(text) {
      // The library catches what the building of nodes throws, reports it with no label and draws something else.
      const failure = writing ? failures.shader(writing.pipeline, text) : failures.line(text, open?.asked.pipeline)
      if (failure && failure.pipeline === open?.asked.pipeline) open.stop()
    },
    shader(text) {
      const { asked } = drawing ?? open ?? {}
      // oxlint-disable-next-line no-console -- it belongs to no program of the framework
      if (!asked) return console.error(text)
      failures.shader(asked.pipeline, text)
      if (asked === open?.asked) open.stop()
    },
  })

  const compiler = hiddenCompiler(renderer)
  async function build(entry: PipelineEntry) {
    const source = sources.get(entry.source)
    if (!source)
      throw new UnknownShaderName(
        `No shader is named "${entry.source}". Known shaders: ${[...sources.keys()].join(', ')}.`,
      )
    const program = find(source, entry.choice, entry.state, true)
    if (program.sourceError) throw Error(program.sourceError)
    const asked = ask(program, entry.targets, entry.geometry)
    if (!failures.recall(asked.pipeline)) {
      const signal = Promise.withResolvers<void>()
      open = { asked, stop: signal.resolve }
      try {
        await Promise.race([signal.promise, compiler.compile(program, entry)])
      } finally {
        open = undefined
      }
    }
    const failure = failures.recall(asked.pipeline)
    if (failure) {
      failure.told = true
      // WebGPU can append diagnostics after the caller has reported the first failure.
      const message = failureText(failure)
      program.reportedError ??= message
      throw Error(message)
    }
    asked.built = program.built = true
    return program.handle
  }

  let last: Promise<unknown> = Promise.resolve()
  function enqueue(entry: PipelineEntry) {
    // Only one build may own an unlabelled failure at a time.
    const result = last.then(() => build(entry))
    last = result.catch(() => {})
    return result
  }
  const seen = () =>
    [...pipelines.values()]
      .filter(({ built, pipeline }) => built && !failures.recall(pipeline))
      .map(({ entry }) => entry)
  return {
    add(added) {
      for (const source of added) know(source)
    },
    program: (source, choice, state) => find(source, choice, state).handle,
    build: enqueue,
    warmPipelines: (manifest, progress) => warm(manifest, enqueue, progress),
    seen,
    get count() {
      return seen().length
    },
    text(id) {
      const { vertex, fragment } = pipelines.get(id) ?? {}
      return vertex && fragment ? { vertex, fragment } : undefined
    },
    shutdown: closeFrame,
    destroy() {
      closeFrame()
      stopListening()
      for (const { handle } of programs.values()) handle.material.dispose()
      compiler.destroy()
    },
  }
}
