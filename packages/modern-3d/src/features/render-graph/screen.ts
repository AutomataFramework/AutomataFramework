import type { Resources3D } from '../frame-targets/resources.ts'
declare const GPUBufferUsage: Record<'COPY_DST' | 'UNIFORM' | 'STORAGE', number>
export function buffer3D(device: GPUDevice, resources: Resources3D, size: number, storage = false) {
  const usage = GPUBufferUsage.COPY_DST | (storage ? GPUBufferUsage.STORAGE : GPUBufferUsage.UNIFORM)
  return resources.keep(device.createBuffer({ size, usage }), size, (value) => value.destroy())
}
export type ScreenLighting3D = { code: string; bind(pass: GPURenderPassEncoder, pipeline: GPURenderPipeline): void }
type Inputs = Record<string, GPUTexture>
export function screenPasses3D(device: GPUDevice, film: GPUBuffer) {
  const linear = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const programs = new Map<string, GPURenderPipeline>()
  return (
    encoder: GPUCommandEncoder,
    label: string,
    to: GPUTexture,
    inputs: Inputs,
    body: string,
    helpers = '',
    storage?: GPUBuffer,
    lighting?: ScreenLighting3D,
  ) => {
    const entries: GPUBindGroupEntry[] = []
    const declarations = Object.entries(inputs).map(([name, image], binding) => {
      entries.push({ binding, resource: image.createView() })
      return `@group(0) @binding(${binding}) var ${name}:${image.format === 'depth24plus' ? 'texture_depth_2d' : 'texture_2d<f32>'};`
    })
    const code = helpers + body
    if (code.includes('linear')) {
      entries.push({ binding: 8, resource: linear })
      declarations.push('@group(0) @binding(8) var linear:sampler;')
    }
    if (code.includes('film[')) {
      entries.push({ binding: 9, resource: { buffer: film } })
      if (!code.includes('var<uniform> film:'))
        declarations.push('@group(0) @binding(9) var<uniform> film:array<vec4f,16>;')
    }
    if (storage) entries.push({ binding: 10, resource: { buffer: storage } })
    const key = label + to.format
    let pipeline = programs.get(key)
    if (!pipeline) {
      const module = device.createShaderModule({
        label,
        code:
          declarations.join('\n') +
          `
 struct Point{@builtin(position) p:vec4f,@location(0) uv:vec2f}
 @vertex fn vertex(@builtin(vertex_index) i:u32)->Point{
 let uv=vec2f(f32(i&1u),f32(i>>1u))*2.;
 return Point(vec4f(uv*vec2f(2,-2)+vec2f(-1,1),0,1),uv);}
 ${lighting?.code ?? ''}
 ${helpers}
 @fragment fn fragment(point:Point)->@location(0) vec4f{
 let uv=point.uv;
 let pixel=vec2i(point.p.xy);
 ${body}
 }`,
      })
      pipeline = device.createRenderPipeline({
        label,
        layout: 'auto',
        vertex: { module },
        fragment: { module, targets: [{ format: to.format }] },
      })
      programs.set(key, pipeline)
    }
    const pass = encoder.beginRenderPass({
      label,
      colorAttachments: [{ view: to.createView(), loadOp: 'clear', storeOp: 'store' }],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    lighting?.bind(pass, pipeline)
    pass.draw(3)
    pass.end()
  }
}
export type ScreenPass3D = ReturnType<typeof screenPasses3D>
