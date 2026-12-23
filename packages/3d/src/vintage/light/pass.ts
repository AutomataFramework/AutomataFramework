import { targetTextures3D, type Resources3D, type Vertices3D, type Layout3D } from '../materials/resources.ts'
import { lightVectors, resolution } from './sun.ts'

export type Shader3D = { layout: Layout3D; vertex: string; fragment: string; wgsl: string; depthOnly?: boolean }
const casters = Symbol('casters')
export function caster3D(shader: Shader3D) {
  let caster = (shader as { [casters]?: Shader3D })[casters]
  if (!caster) {
    const splat = shader.layout.instances
    const fragment = splat
      ? 'in vec2 local; in vec4 pigment; void main(){if((1.-smoothstep(0.5,1.,dot(local,local)))*pigment.a<0.08)discard;}'
      : 'void main(){}'
    const coverage = splat
      ? 'if((1.-smoothstep(0.5,1.,dot(point.local,point.local)))*point.pigment.a<0.08){discard;}'
      : ''
    const wgsl = shader.wgsl.split('@fragment')[0] + `@fragment fn fragment(point:Point){${coverage}}`
    caster = { ...shader, fragment, wgsl, depthOnly: true }
    Object.defineProperty(shader, casters, { value: caster, configurable: true })
  }
  return caster
}

export function cast3D<Command extends { data: Vertices3D; shader: Shader3D }>(
  commands: Command[],
  lights: Vertices3D,
  signed: boolean,
  draw: (command: Command) => void,
) {
  for (const command of commands) {
    const shadow = command.data.slice()
    shadow.set(lights.subarray(384, 400))
    if (!signed) for (const row of [2, 6, 10, 14]) shadow[row] = (shadow[row]! + shadow[row + 1]!) * 0.5
    shadow[69] = shadow[70] = 1.7 / resolution
    draw({ ...command, shader: caster3D(command.shader), data: shadow })
  }
}

export function glShadow3D(gl: WebGL2RenderingContext, resources: Resources3D) {
  const map = resources.keep(gl.createTexture(), resolution ** 2 * 4, (value) => gl.deleteTexture(value))
  const frame = resources.keep(gl.createFramebuffer(), 0, (value) => gl.deleteFramebuffer(value))
  const target = gl.TEXTURE_2D
  gl.bindTexture(target, map)
  gl.texStorage2D(target, 1, gl.DEPTH_COMPONENT24, resolution, resolution)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, target, map, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  let lights: Vertices3D
  return {
    begin(data: Vertices3D) {
      lights = data
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.viewport(0, 0, resolution, resolution)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      gl.clearBufferfv(gl.DEPTH, 0, [1])
    },
    bind(program: WebGLProgram, data: Vertices3D) {
      gl.uniform4fv(gl.getUniformLocation(program, 'drawData[0]'), data, 0, 80)
      gl.uniform4fv(gl.getUniformLocation(program, 'lights[0]'), lights)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(target, map)
      gl.uniform1i(gl.getUniformLocation(program, 'shadowMap'), 2)
    },
  }
}
export function gpuShadow3D(device: GPUDevice, resources: Resources3D) {
  const view = targetTextures3D(device, resources, resolution, resolution)('depth24plus').createView()
  const size = lightVectors * 16
  const usage = GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  const buffer = resources.keep(device.createBuffer({ size, usage }), size, (value) => value.destroy())
  return {
    entries: [
      { binding: 4, resource: { buffer } },
      { binding: 5, resource: view },
    ],
    render(data: Vertices3D, draw: (pass: GPURenderPassEncoder) => void) {
      const encoder = device.createCommandEncoder()
      device.queue.writeBuffer(buffer, 0, data)
      const pass = encoder.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
      })
      draw(pass)
      pass.end()
      device.queue.submit([encoder.finish()])
    },
  }
}
declare const GPUBufferUsage: Record<'COPY_DST' | 'UNIFORM', number>
