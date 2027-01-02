/** One pipeline as the library is asked to build it. */
export type Pipeline = {
  readonly id: string
  /** The program key. */
  readonly program: string
  /** What tells two pipelines of one shader text apart: the draw state, the target formats and the geometry. */
  readonly state: string
  /** The module, the choice, the backend, the targets and the geometry, for a message. */
  readonly about: string
  /** The text that the library wrote, once it is known. */
  text?: string
}
/** What the library said about one pipeline that did not build. */
export type Failure = {
  readonly pipeline: Pipeline
  readonly lines: string[]
  readonly encoders: Set<string>
  /** Its error was thrown or written, so a line that comes later writes nothing. */
  told: boolean
}
export const failureText = ({ pipeline, lines }: Failure) => pipeline.about + '\n' + lines.join('\n')

const failed = /WebGPURenderer: (Render|Async render) pipeline creation failed \(renderPipeline_([^]*?)_(\d+)\): /
const diagnostic = /WebGPURenderer \[renderPipeline_([^]*)_(\d+) \/ (?:vertex|fragment) error\]/
const brokenModule = /ShaderModule(?:Descriptor)? "+(?:vertex|fragment)_([^"]*)"/
const brokenPipeline = /Invalid RenderPipeline "renderPipeline_([^"]*)_\d+"/
const encoder = /CommandEncoder "([^"]*)"/

/**
 * Ties each line of the library to one pipeline, or to none, and remembers every failure. The library reports a
 * broken text once and stays silent for an equal one, so silence is no proof that a pipeline was built.
 */
export function failureLog(write: (text: string) => void) {
  const byId = new Map<string, Failure>()
  const byText = new Map<string, Failure>()
  const byState = new Map<string, Failure>()
  /** Only the most recent pipeline of each program can receive a diagnostic. */
  const asked = new Map<string, Pipeline>()
  const news: Failure[] = []
  const waiting: string[] = []

  const stateKey = ({ text, state }: Pipeline) => text + '\n' + state
  function remember(pipeline: Pipeline, known?: Failure): Failure {
    const failure = { pipeline, lines: [...(known?.lines ?? [])], encoders: new Set<string>(), told: false }
    byId.set(pipeline.id, failure)
    news.push(failure)
    return failure
  }
  function attach(failure: Failure, line: string) {
    failure.lines.push(line)
    const name = encoder.exec(line)?.[1]
    if (name) failure.encoders.add(name)
  }
  function fail(pipeline: Pipeline, line: string, shader: boolean) {
    // A repeated broken module may only have diagnostics on the first build.
    const failure = byId.get(pipeline.id) ?? remember(pipeline, byText.get(pipeline.text ?? ''))
    attach(failure, line)
    if (pipeline.text === undefined) return failure
    byState.set(stateKey(pipeline), failure)
    if (shader && !byText.has(pipeline.text)) byText.set(pipeline.text, failure)
    return failure
  }
  function close() {
    for (const failure of news.splice(0)) {
      if (failure.told) continue
      for (const line of waiting.splice(0)) attach(failure, line)
      failure.told = true
      write(failureText(failure))
    }
    waiting.splice(0).forEach(write)
  }
  /** The first failure of a program, with any targets and any geometry. */
  function ofProgram(program: string) {
    return [...byId.values()].find(({ pipeline }) => pipeline.program === program)
  }
  return {
    ask(pipeline: Pipeline) {
      asked.set(pipeline.program, pipeline)
    },
    /** Takes one error line of the WebGPU backend. `open` is the pipeline that `build` waits for. */
    line(text: string, open?: Pipeline): Failure | undefined {
      const failedBuild = failed.exec(text)
      const shader = diagnostic.exec(text)?.[1] ?? brokenModule.exec(text)?.[1]
      const program = failedBuild?.[2] ?? brokenPipeline.exec(text)?.[1] ?? shader
      // Only `compileAsync` writes this form, so the line belongs to the entry that `build` waits for.
      const built = open?.program === program && failedBuild?.[1] === 'Async render'
      const latest = program && asked.get(program)
      const pipeline = built ? open : latest && (byId.get(latest.id)?.pipeline ?? latest)
      if (pipeline) return fail(pipeline, text, shader !== undefined)
      const name = encoder.exec(text)?.[1]
      const holder = name && [...byId.values()].find(({ encoders }) => encoders.has(name))
      if (holder) holder.lines.push(text)
      else waiting.push(text)
      return undefined
    },
    /** A shader error that the caller tied to a pipeline. */
    shader: (pipeline: Pipeline, text: string) => fail(pipeline, text, true),
    /** Looks for the failure of an equal pipeline or of an equal text, and keeps it for this pipeline too. */
    recall(pipeline: Pipeline): Failure | undefined {
      const own = byId.get(pipeline.id)
      if (own) return own
      if (pipeline.text === undefined) return undefined
      const equal = byText.get(pipeline.text) ?? byState.get(stateKey(pipeline))
      return equal && remember(pipeline, equal)
    },
    ofProgram,
    close,
  }
}
