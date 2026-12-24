import { getConsoleFunction, setConsoleFunction, type WebGPURenderer } from 'three/webgpu'

export type Listener = {
  /**
   * Whether a line is about this renderer: the material that it names is one of its programs, or it names none while
   * this renderer writes a shader, which only one renderer does at a time.
   */
  owns(materialId: number | undefined): boolean
  /** An error line of the library. */
  line(text: string): void
  /** A WebGL2 program that did not link, in the words of the driver. */
  shader(text: string): void
}
const routes = Symbol('renderer listeners')
type ConsoleRoute = ReturnType<typeof getConsoleFunction> & { [routes]?: Set<Listener> }
const label = /renderPipeline_[^]*?_(\d+)(?:\)| \/)/

/** The library has one console for all its renderers, so each line goes to the renderer that it names. */
function hear(listeners: Set<Listener>, type: 'log' | 'warn' | 'error', message: string, ...rest: unknown[]) {
  const material = label.exec(message)?.[1]
  const owner =
    type === 'error' &&
    [...listeners].find((listener) => listener.owns(material === undefined ? undefined : Number(material)))
  if (owner) return owner.line(message)
  // oxlint-disable-next-line no-console -- what is no failure of a program goes on as the library would write it
  console[type](message, ...rest)
}

/** Sends the errors of one renderer to its programs, and gives the function that stops it. */
export function listen(renderer: WebGPURenderer, listener: Listener) {
  const current: ConsoleRoute | null = getConsoleFunction()
  const listeners = current?.[routes] ?? new Set<Listener>()
  if (!listeners.size) setConsoleFunction(Object.assign(hear.bind(null, listeners), { [routes]: listeners }))
  listeners.add(listener)
  // The library gives an object here, and its types say a string.
  renderer.onError = (problem: unknown) => {
    const { api, type, message } = problem as { api: string; type: string; message: string }
    listener.line(`THREE.WebGPURenderer: Uncaptured ${api} ${type}: ${message}`)
  }
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const words = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)]
    // Chromium ends a driver message with a zero byte.
    listener.shader(
      words
        .map((text) => (text ?? '').replaceAll('\0', '').trim())
        .filter(Boolean)
        .join('\n'),
    )
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size && (getConsoleFunction() as ConsoleRoute | null)?.[routes] === listeners)
      setConsoleFunction(null as never)
  }
}
