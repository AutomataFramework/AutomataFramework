import { toneWGSL } from './high.ts'
export function gpuScreen3D(device: GPUDevice, hdr: boolean) {
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const pipelines = [false, true].map((depth) => {
    const module = device.createShaderModule({
      code:
        toneWGSL +
        `
 struct Point{@builtin(position) p:vec4f,@location(0) uv:vec2f}
 @vertex fn vertex(@builtin(vertex_index) i:u32)->Point{
 let uv=vec2f(f32(i&1u),f32(i>>1u))*2.;
 return Point(vec4f(uv*vec2f(2,-2)+vec2f(-1,1),0,1),uv);}
 @group(0) @binding(0) var image:${depth ? 'texture_depth_2d' : 'texture_2d<f32>'};
 @group(0) @binding(1) var filtering:sampler;
 @fragment fn fragment(i:Point)->@location(0) vec4f{
 ${
   depth
     ? `let z=u32(round(textureLoad(image,vec2i(i.p.xy),0)*16777215.));
 return vec4f(vec4u(z&255u,(z>>8u)&255u,z>>16u,255u))/255.;`
     : `let c=textureSample(image,filtering,i.uv).rgb;return vec4f(${hdr ? 'tone(c)' : 'c'},1.);`
 }
 }`,
    })
    return device.createRenderPipeline({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format: 'rgba8unorm' }] },
    })
  })
  function screen(image: GPUTexture, to: GPUTexture) {
    const depth = image.format === 'depth24plus'
    const pipeline = pipelines[Number(depth)]!
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: image.createView() }]
    if (!depth) entries.push({ binding: 1, resource: sampler })
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: to.createView(), loadOp: 'clear', storeOp: 'store' }],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    pass.draw(3)
    pass.end()
    device.queue.submit([encoder.finish()])
  }
  return screen
}
