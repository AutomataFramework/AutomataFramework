import { programs, stub } from './programs.ts'

type Failure = { language: string; index: number; line: number; column?: number; message: string }

export async function check(trace: boolean) {
  // The diagnostic pass only records marked sources, without allocating either graphics context.
  if (trace) return collect()
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) throw Error('Shader checks require WebGL2')
  try {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter) throw Error('Shader checks require WebGPU')
    const device = await adapter.requestDevice()
    try {
      return await collect({ gl, device })
    } finally {
      device.destroy()
    }
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

// Record exactly what reaches shaderSource and createShaderModule, including backend headers.
async function collect(context?: { gl: WebGL2RenderingContext; device: GPUDevice }) {
  const gl = context?.gl
  const device = context?.device
  const sources: string[] = []
  const failures: Failure[] = []
  const pipelineFailures: Failure[] = []
  const pending: Promise<void>[] = []
  const modules = new Map<GPUShaderModule, number>()
  let links = 0
  let pipelines = 0
  function link() {
    links++
    if (!gl) return
    const program = gl.createProgram()!
    const vertex = sources.length - 2
    for (const index of [vertex, vertex + 1]) {
      const shader = gl.createShader(index === vertex ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER)!
      gl.shaderSource(shader, sources[index]!)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader) ?? ''
        const message = log.split('\n').find((entry) => entry.includes('ERROR:')) ?? log
        const line = Number(/ERROR:\s*\d+:(\d+)/.exec(message)?.[1] ?? 1)
        failures.push({ language: 'GLSL', index, line, message })
      }
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !failures.some((failure) => failure.index >= vertex)) {
      const message = gl.getProgramInfoLog(program) || 'Link failed'
      // Link diagnostics name the unmatched varying, without a source line.
      const fragment = sources[vertex + 1]!.split('\n')
      const varying = /'(\w+)'/.exec(message)?.[1]
      const line = fragment.findIndex((text) => varying && text.includes(varying))
      failures.push({
        language: 'GLSL',
        index: vertex + 1,
        line: line >= 0 ? line + 1 : fragment.findIndex((text) => text.includes('void main')) + 1,
        message,
      })
    }
    gl.deleteProgram(program)
  }
  const graphics = stub<WebGL2RenderingContext>({
    shaderSource: (_shader: WebGLShader, code: string) => sources.push(code),
    linkProgram: link,
  })

  function pipeline(module: GPUShaderModule, build: (gpu: GPUDevice) => Promise<unknown>) {
    pipelines++
    if (device)
      pending.push(
        build(device).then(
          () => {},
          (error) => {
            const index = modules.get(module)!
            const line = sources[index]!.split('\n').findIndex((text) => /@(vertex|compute)/.test(text)) + 1
            pipelineFailures.push({ language: 'WGSL', index, line, message: String(error) })
          },
        ),
      )
    return stub()
  }
  device?.pushErrorScope('validation')
  const compiler = stub<GPUDevice>({
    queue: stub(),
    createTexture: ({ format }: GPUTextureDescriptor) => stub({ format, width: 16, height: 16 }),
    createPipelineLayout: device?.createPipelineLayout.bind(device),
    createBindGroupLayout: device?.createBindGroupLayout.bind(device),
    createShaderModule(descriptor: GPUShaderModuleDescriptor) {
      const index = sources.push(descriptor.code) - 1
      if (!device) return stub()
      const module = device.createShaderModule(descriptor)
      modules.set(module, index)
      pending.push(
        module.getCompilationInfo().then((info) => {
          for (const { type, lineNum, linePos, message } of info.messages)
            if (type === 'error') failures.push({ language: 'WGSL', index, line: lineNum, column: linePos, message })
        }),
      )
      return module
    },
    createRenderPipeline: (description: GPURenderPipelineDescriptor) =>
      pipeline(description.vertex.module, (gpu) => gpu.createRenderPipelineAsync(description)),
    createComputePipeline: (description: GPUComputePipelineDescriptor) =>
      pipeline(description.compute.module, (gpu) => gpu.createComputePipelineAsync(description)),
  })
  programs(graphics, compiler)
  const validation = await device?.popErrorScope()
  await Promise.all(pending)
  // Prefer the compiler's precise diagnostic over the subsequent "invalid shader module".
  for (const failure of pipelineFailures)
    if (!failures.some((other) => other.index === failure.index)) failures.push(failure)
  if (validation && !failures.length) throw Error(validation.message)
  // Pin the current inventory so dropping a look, tier or pass cannot silently shrink the gate.
  if (links < 33 || pipelines < 107 || sources.length !== links * 2 + pipelines)
    throw Error('Incomplete shader inventory')
  return { sources, failures, links, pipelines }
}
