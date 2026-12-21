import { test, expect } from '@playwright/test'
import { directionalEnergy3D } from '../src/features/material-settings/energy.ts'
import { headerWGSL } from '../src/features/pbr-shaders/high.ts'
import { fragmentGLSL } from '../src/features/pbr-shaders-low/low.ts'
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})

// Integrate a white furnace at normal incidence. Rotate the view and surface
// together relative to the fixed light. A quartic substitution resolves narrow peaks.
const glsl =
  fragmentGLSL +
  `
out vec4 result;
void main(){
 float total=0.;
 for(int i=0;i<512;i++){
 float t=(float(i)+.5)/512.,u=1.-t*t*t*t;
 vec3 n=normalize(vec3(-.5,.8,.6))*u+normalize(vec3(.8,.5,0.))*sqrt(1.-u*u);
 total+=8.*t*t*t*shade(vec3(1),d[0].y,d[0].x,n,-n,vec3(0),1.).x;
 }
 result=vec4(total/1024.,0.,0.,1.);
}`
const wgsl =
  headerWGSL(true) +
  `
@group(0) @binding(6) var<storage,read_write> result:array<f32>;
@compute @workgroup_size(1) fn integrate(){
 var total=0.;
 for(var i=0;i<512;i++){
 let t=(f32(i)+.5)/512.;let u=1.-t*t*t*t;
 let n=normalize(vec3f(-.5,.8,.6))*u+normalize(vec3f(.8,.5,0.))*sqrt(1.-u*u);
 total+=8.*t*t*t*shade(vec3f(1),d[0].y,d[0].x,n,-n,vec3f(0),1.).x;
 }
 result[0]=total/512.;
}`
const rows = Array.from({ length: 20 }, (_, i) => {
  const data = new Float32Array(416 * 4)
  data[0] = (1 + (i % 10)) / 10
  data[1] = Math.floor(i / 10)
  data.set(directionalEnergy3D(data[0]!), 40)
  return [...data]
})
test('RST-51 white furnace keeps energy across the roughness sweep on WebGL2 and WebGPU', async ({ page }) => {
  await page.route('http://localhost/furnace', (route) =>
    route.fulfill({ body: '<canvas width="1" height="1"></canvas>', contentType: 'text/html' }),
  )
  await page.goto('http://localhost/furnace')
  const energy = await page.evaluate(
    async ({ glslSource, wgslSource, values }) => {
      const gl = document.querySelector('canvas')!.getContext('webgl2')!
      const program = gl.createProgram()
      function attach(kind: number, source: string) {
        const shader = gl.createShader(kind)!
        gl.shaderSource(shader, '#version 300 es\nprecision highp float;precision highp int;\n' + source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)!)
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
      }
      attach(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}')
      attach(gl.FRAGMENT_SHADER, glslSource)
      gl.linkProgram(program)
      gl.useProgram(program)
      const result = values.map((data) => {
        gl.uniform4fv(gl.getUniformLocation(program, 'drawData[0]'), data.slice(0, 80))
        gl.drawArrays(gl.POINTS, 0, 1)
        const pixel = new Uint8Array(4)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        return (pixel[0]! * 2) / 255
      })
      gl.deleteProgram(program)
      const device = await (await navigator.gpu.requestAdapter())!.requestDevice()
      const pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module: device.createShaderModule({ code: wgslSource }) },
      })
      const input = device.createBuffer({ size: 416 * 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
      const output = device.createBuffer({ size: 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
      const read = device.createBuffer({
        size: 4 * values.length,
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
      })
      const group = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: input } },
          { binding: 6, resource: { buffer: output } },
        ],
      })
      for (const [i, data] of values.entries()) {
        device.queue.writeBuffer(input, 0, new Float32Array(data))
        const encoder = device.createCommandEncoder()
        const pass = encoder.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(1)
        pass.end()
        encoder.copyBufferToBuffer(output, 0, read, i * 4, 4)
        device.queue.submit([encoder.finish()])
      }
      await read.mapAsync(GPUMapMode.READ)
      result.push(...new Float32Array(read.getMappedRange()))
      read.unmap()
      device.destroy()
      return result
    },
    { glslSource: glsl, wgslSource: wgsl, values: rows },
  )
  for (const [i, value] of energy.entries()) expect(Math.abs(value - 1), 'sample ' + i).toBeLessThanOrEqual(0.02)
})

declare const GPUBufferUsage: Record<'UNIFORM' | 'COPY_DST' | 'STORAGE' | 'COPY_SRC' | 'MAP_READ', number>
declare const GPUMapMode: { READ: number }
