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

const programOf = (line: string) =>
  failed.exec(line)?.[2] ?? diagnostic.exec(line)?.[1] ?? brokenPipeline.exec(line)?.[1] ?? brokenModule.exec(line)?.[1]

/**
 * Ties each line of the library to one pipeline, or to none, and remembers every failure. The library reports a
 * broken text once and stays silent for an equal one, so silence is no proof that a pipeline was built.
 */
export function failureLog(write: (text: string) => void) {
  const byId = new Map<string, Failure>()
  const byText = new Map<string, Failure>()
  const byState = new Map<string, Failure>()
  /** Every pipeline that the library was asked for, the newest last. */
  const asked = new Map<string, Pipeline>()
  const news = new Set<Failure>()
  let waiting: string[] = []

  const stateKey = ({ text, state }: Pipeline) => text + '\n' + state
  /** The newest pipeline of a program, because only a new one can bring a line. */
  function newest(program: string) {
    return [...asked.values()].findLast((pipeline) => pipeline.program === program)
  }
  function attach(failure: Failure, line: string) {
    failure.lines.push(line)
    const name = encoder.exec(line)?.[1]
    if (name) failure.encoders.add(name)
  }
  function fail(pipeline: Pipeline, line: string, shader: boolean) {
    let failure = byId.get(pipeline.id)
    if (!failure) {
      // For a known broken text the library names only the first module, so the reason comes from that failure.
      const known = byText.get(pipeline.text ?? '')
      failure = { pipeline, lines: [...(known?.lines ?? [])], encoders: new Set(), told: false }
      byId.set(pipeline.id, failure)
      news.add(failure)
    }
    attach(failure, line)
    if (pipeline.text === undefined) return failure
    byState.set(stateKey(pipeline), failure)
    if (shader && !byText.has(pipeline.text)) byText.set(pipeline.text, failure)
    return failure
  }
  function close() {
    const found = [...news].filter(({ told }) => !told)
    news.clear()
    const [first] = found
    for (const line of waiting) {
      if (first) attach(first, line)
      else write(line)
    }
    waiting = []
    for (const failure of found) {
      failure.told = true
      write(failureText(failure))
    }
  }
  /** The first failure of a program, with any targets and any geometry. */
  function ofProgram(program: string) {
    return [...byId.values()].find(({ pipeline }) => pipeline.program === program)
  }
  return {
    ask(pipeline: Pipeline) {
      // Asked for again, it is the newest once more.
      asked.delete(pipeline.id)
      asked.set(pipeline.id, pipeline)
    },
    /** Takes one error line of the WebGPU backend. `open` is the pipeline that `build` waits for. */
    line(text: string, open?: Pipeline): Failure | undefined {
      const program = programOf(text)
      // Only `compileAsync` writes this form, so the line belongs to the entry that `build` waits for.
      const built = open?.program === program && failed.exec(text)?.[1] === 'Async render'
      const latest = program && newest(program)
      const pipeline = built ? open : latest && (byId.get(latest.id)?.pipeline ?? latest)
      if (pipeline) return fail(pipeline, text, diagnostic.test(text) || brokenModule.test(text))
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
      if (!equal) return undefined
      const failure: Failure = { pipeline, lines: [...equal.lines], encoders: new Set(), told: false }
      byId.set(pipeline.id, failure)
      news.add(failure)
      return failure
    },
    ofProgram,
    close,
  }
}
