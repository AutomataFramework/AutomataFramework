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
  sourceError: string | undefined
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
type Asked = Pipeline & {
  owner: Program
  entry: PipelineEntry
  shaders?: { vertex: string; fragment: string }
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
  const byMaterial = new Map<number, Program>()
  const pipelines = new Map<string, Asked>()
  // oxlint-disable-next-line no-console -- a broken shader in a draw has no caller to throw to
  const failures = failureLog((text) => console.error(text))
  const owner = ownerOutput()
  renderer.setMRT(owner.output)

  function know(source: ShaderSource) {
    const { name } = source
    const held = sources.get(name)
    if (held && held !== source) throw Error(`Two shaders are named "${name}".`)
    sources.set(name, source)
  }
  function find(source: ShaderSource, choice?: ShaderChoice, state?: DrawState, preparing = false): Program {
    know(source)
    const entry = { source: source.name, choice: completeChoice(source, choice), state: completeState(state) }
    const key = programKey(source.name, entry.choice, entry.state)
    const held = programs.get(key)
    if (held) return held
    let result: Pick<Program, 'inputs' | 'outputs'> & { material: NodeMaterial; read: ShaderSource['inputs'] }
    let buildError: string | undefined
    try {
      result = makeProgram(source, entry.choice, entry.state, globals, key)
    } catch (error) {
      if (!preparing) throw error
      // A module can throw before Three receives a node. Keep its failed handle for the fallback.
      buildError = `The shader "${source.name}" did not build on ${api}. ${String(error)}`
      result = { material: new NodeMaterial(), inputs: new Map(), read: [], outputs: [] }
    }
    const { material, inputs, outputs, read } = result
    const program: Program = {
      entry,
      sourceError: buildError,
      inputs,
      outputs,
      built: false,
      handle: {
        name: source.name,
        key,
        instanceUniforms: source.instanceUniforms ?? [],
        inputs: read,
        material,
        get ready() {
          return program.built && !failures.ofProgram(key)
        },
        get error() {
          const failure = failures.ofProgram(key)
          return buildError ?? program.reportedError ?? (failure && failureText(failure))
        },
      },
    }
    programs.set(key, program)
    byMaterial.set(material.id, program)
    return program
  }

  function ask(program: Program, targets: readonly TextureFormat[], geometry: GeometryKind): Asked {
    const { key } = program.handle
    const id = pipelineKey(key, targets, geometry)
    const { source, choice, state } = program.entry
    const parameters = Object.entries(choice.parameters).map((entry) => entry.join(' '))
    const asked: Asked = pipelines.get(id) ?? {
      owner: program,
      entry: { id, ...program.entry, targets, geometry },
      built: false,
      id,
      program: key,
      state: [JSON.stringify(state), ...targets, geometry].join(' '),
      about: `The shader "${source}" did not build on ${api}. Choice: ${[...choice.features, ...parameters].join(', ') || 'none'}. Targets: ${targets.join(', ') || 'the canvas'}. Geometry: ${geometry}.`,
    }
    pipelines.set(id, asked)
    failures.ask(asked)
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
    for (const asked of drawn) if (!failures.recall(asked)) asked.built = asked.owner.built = true
    drawn.clear()
    failures.close()
  }
  const { _nodes: nodes } = renderer as unknown as { _nodes: LibraryNodes }
  const write = nodes.getForRender.bind(nodes)
  nodes.getForRender = (draw, ...rest) => {
    const program = byMaterial.get(draw.material.id)
    if (!program) return write(draw, ...rest)
    const { textures, depthTexture } = draw.context
    const targets = (textures ?? []).map(formatOf)
    if (depthTexture) targets.push(formatOf(depthTexture))
    const asked = ask(
      program,
      targets.filter((format) => !!format),
      draw.geometry.name as GeometryKind,
    )
    if (drawing) {
      drawing.asked = asked
      drawn.add(asked)
    }
    writing = asked
    try {
      const text = write(draw, ...rest)
      const { vertexShader: vertex, fragmentShader: fragment } = text
      if (vertex && fragment) asked.shaders = { vertex, fragment }
      else delete asked.shaders
      asked.text = vertex + '\n' + fragment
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
    const program = byMaterial.get(material.id)
    if (program) {
      const { key } = program.handle
      if (program.sourceError || failures.ofProgram(key)) return
      applyInputs(object, key, program.inputs)
    }
    owner.id.value = ownerOf(object)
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
      return byMaterial.has(materialId)
    },
    line(text) {
      // The library catches what the building of nodes throws, reports it with no label and draws something else.
      const failure = writing ? failures.shader(writing, text) : failures.line(text, open?.asked)
      if (failure && failure.pipeline === open?.asked) open.stop()
    },
    shader(text) {
      const asked = (drawing ?? open)?.asked
      // oxlint-disable-next-line no-console -- it belongs to no program of the framework
      if (!asked) return console.error(text)
      failures.shader(asked, text)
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
    if (!failures.recall(asked)) {
      const signal = Promise.withResolvers<void>()
      open = { asked, stop: signal.resolve }
      try {
        await Promise.race([signal.promise, compiler.compile(program, entry)])
      } finally {
        open = undefined
      }
    }
    const failure = failures.recall(asked)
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
    [...pipelines.values()].filter((asked) => asked.built && !failures.recall(asked)).map(({ entry }) => entry)
  return {
    add: (added) => added.forEach(know),
    program: (source, choice, state) => find(source, choice, state).handle,
    build: enqueue,
    warmPipelines: (manifest, progress) => warm(manifest, enqueue, progress),
    seen,
    get count() {
      return seen().length
    },
    text: (id) => pipelines.get(id)?.shaders,
    shutdown: closeFrame,
    destroy() {
      closeFrame()
      stopListening()
      for (const { handle } of programs.values()) handle.material.dispose()
      compiler.destroy()
    },
  }
}
