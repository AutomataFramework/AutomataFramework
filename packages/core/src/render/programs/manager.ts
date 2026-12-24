import {
  Mesh,
  OrthographicCamera,
  RenderTarget,
  Scene,
  type BufferGeometry,
  DepthTexture,
  type Material,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu'
import { failureLog, failureText, type Pipeline } from '../failures/log.ts'
import { formatOf, formats, isDepth } from '../pictures/formats.ts'
import { programGeometry } from './geometry.ts'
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
  readonly entry: Pick<PipelineEntry, 'source'> & { choice: Required<ShaderChoice>; state: Required<DrawState> }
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

/** Names one program with its targets and its geometry, as `seen` gives it and `build` takes it. */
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

export function programManager(renderer: WebGPURenderer, api: GpuInfo['api']): ProgramManager {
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
  function find(source: ShaderSource, choice?: ShaderChoice, state?: DrawState): Program {
    know(source)
    const entry = { source: source.name, choice: completeChoice(source, choice), state: completeState(state) }
    const key = programKey(source.name, entry.choice, entry.state)
    const held = programs.get(key)
    if (held) return held
    const { material, inputs, outputs } = makeProgram(source, entry.choice, entry.state, key)
    const program: Program = {
      entry,
      inputs,
      outputs,
      built: false,
      handle: {
        name: source.name,
        key,
        inputs: source.inputs.filter(({ name }) => inputs.has(name)),
        material,
        get ready() {
          return program.built && !failures.ofProgram(key)
        },
        get error() {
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
    if (program && failures.ofProgram(program.handle.key)) return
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

  // The library frees a pipeline with the last thing that uses it, so what `build` made stays until the end.
  const hidden = new Map<string, Mesh | RenderTarget>()
  function keep<Kept extends Mesh | RenderTarget>(key: string, make: () => Kept) {
    if (!hidden.has(key)) hidden.set(key, make())
    return hidden.get(key) as Kept
  }
  function hiddenTarget({ outputs }: Program, targets: readonly TextureFormat[]) {
    const colours = targets.filter((format) => !isDepth(format))
    const depth = targets.find(isDepth)
    const names = ['output', ...outputs, 'owner'].slice(0, colours.length)
    return keep([...targets, ...names].join(), () => {
      const target = new RenderTarget(1, 1, {
        count: colours.length,
        depthBuffer: Boolean(depth),
        stencilBuffer: depth === 'depth24plus-stencil8',
      })
      for (const [index, texture] of target.textures.entries()) {
        const { format, type } = formats[colours[index]!]
        Object.assign(texture, { name: names[index], format, type })
      }
      if (depth) {
        const { format, type } = formats[depth]
        target.depthTexture = Object.assign(new DepthTexture(1, 1), { format, type })
      }
      return target
    })
  }
  const camera = new OrthographicCamera()
  /** Asks the library for a pipeline, and gives the promise that may never settle. */
  function compile(program: Program, entry: PipelineEntry) {
    const mesh = keep(program.handle.key + entry.geometry, () => {
      const made = new Mesh(programGeometry(entry.geometry), program.handle.material)
      made.frustumCulled = false
      return made
    })
    const target = entry.targets.length ? hiddenTarget(program, entry.targets) : null
    const before = { target: renderer.getRenderTarget(), depth: renderer.depth }
    renderer.setRenderTarget(target)
    // `compileAsync` takes the depth of the canvas for every target, and a draw takes the depth of its own.
    renderer.depth = target ? target.depthBuffer : before.depth
    try {
      return renderer.compileAsync(new Scene().add(mesh), camera)
    } finally {
      renderer.setRenderTarget(before.target)
      renderer.depth = before.depth
    }
  }
  async function build(entry: PipelineEntry) {
    const source = sources.get(entry.source)
    if (!source) throw Error(`No shader is named "${entry.source}". Known shaders: ${[...sources.keys()].join(', ')}.`)
    const program = find(source, entry.choice, entry.state)
    const asked = ask(program, entry.targets, entry.geometry)
    if (!failures.recall(asked.pipeline)) {
      const signal = Promise.withResolvers<void>()
      open = { asked, stop: signal.resolve }
      try {
        await Promise.race([signal.promise, compile(program, entry)])
      } finally {
        open = undefined
      }
    }
    const failure = failures.recall(asked.pipeline)
    if (failure) {
      failure.told = true
      throw Error(failureText(failure))
    }
    asked.built = program.built = true
    return program.handle
  }

  let last: Promise<unknown> = Promise.resolve()
  const seen = () =>
    [...pipelines.values()]
      .filter(({ built, pipeline }) => built && !failures.recall(pipeline))
      .map(({ entry }) => entry)
  return {
    add(added) {
      for (const source of added) know(source)
    },
    program: (source, choice, state) => find(source, choice, state).handle,
    build(entry) {
      // One at a time, so a line of the library with no label can only belong to one entry.
      const result = last.then(() => build(entry))
      last = result.catch(() => {})
      return result
    },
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
      for (const kept of hidden.values()) {
        if (kept instanceof Mesh) kept.geometry.dispose()
        else {
          kept.depthTexture?.dispose()
          kept.dispose()
        }
      }
      hidden.clear()
    },
  }
}
