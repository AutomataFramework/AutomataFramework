import type { GradeSettings } from '@automataframework/core/render'
import { gradeData3D, type GraphicsBackend3D } from '@automataframework/3d'
import { toneGLSL3D, toneWGSL3D, sharpenGLSL3D, sharpenWGSL3D } from '@automataframework/3d/scene'
import { buffer3D, screenPasses3D } from '../../src/modern/frame/screen.ts'
import { resources3D, targetTextures3D } from '../../src/modern/frame/resources.ts'
import { readTexture3D } from '../../src/modern/frame/read.ts'

function webgl() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 9
  const gl = canvas.getContext('webgl2')!
  const program = gl.createProgram()
  function attach(kind: number, code: string) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)!)
    gl.attachShader(program, shader)
  }
  attach(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}')
  attach(
    gl.FRAGMENT_SHADER,
    `uniform sampler2D image;out vec4 colour;
 ${toneGLSL3D('grade')}${sharpenGLSL3D('grade', 'image')}
 void main(){vec2 uv=gl_FragCoord.xy/9.;colour=vec4(tone(sharpen(uv),uv),1.);}`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)!)
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  const input = new Uint8Array(324)
  for (let i = 0; i < input.length; i += 4) input.set(i === 160 ? [40, 28, 20, 255] : [25, 18, 12, 255], i)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 9, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, input)
  return {
    close: () => gl.deleteProgram(program),
    draw(data: Float32Array) {
      gl.uniform4fv(gl.getUniformLocation(program, 'grade[0]'), data)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const pixels = new Uint8Array(324)
      gl.readPixels(0, 0, 9, 9, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (gl.getError()) throw Error('Grade failed to draw.')
      return pixels
    },
  }
}
async function webgpu() {
  const device = await (await navigator.gpu.requestAdapter())!.requestDevice()
  const backend = { account() {} } as unknown as GraphicsBackend3D
  const resources = resources3D(backend)
  const film = buffer3D(device, resources, 256)
  const pass = screenPasses3D(device, film)
  const texture = targetTextures3D(device, resources, 9, 9)
  const image = texture('rgba8unorm'),
    output = texture('rgba8unorm')
  const encoder = device.createCommandEncoder()
  pass(
    encoder,
    'patch',
    image,
    {},
    'return vec4f(select(vec3f(25,18,12),vec3f(40,28,20),all(pixel==vec2i(4)))/255.,1.);',
  )
  device.queue.submit([encoder.finish()])
  const slot = { uniform: 'film', group: 0, binding: 9 }
  return {
    close() {
      resources.close()
      device.destroy()
    },
    draw(data: Float32Array<ArrayBuffer>) {
      device.queue.writeBuffer(film, 0, data)
      const command = device.createCommandEncoder()
      pass(
        command,
        'graded',
        output,
        { image },
        'return vec4f(tone(sharpen(uv),uv),1.);',
        toneWGSL3D(slot) + sharpenWGSL3D(slot, 'image'),
      )
      device.queue.submit([command.finish()])
      return readTexture3D(backend, device, output)
    },
  }
}
export async function grades(gpu: boolean, physical: boolean, controls: GradeSettings[]) {
  const renderer = gpu ? await webgpu() : webgl()
  try {
    return await Promise.all(
      controls.map(async (grade) => {
        const data = new Float32Array(64)
        gradeData3D({ sharpness: 0, ...grade }, {}, data)
        if (!physical) data[16] = -1
        return Array.from(await renderer.draw(data))
      }),
    )
  } finally {
    renderer.close()
  }
}
