import type { Resources3D } from '../frame-targets/resources.ts'
import type { modernTiers3D } from '../tier-table/table.ts'
// Camera-centred two metre cells. Outside the grid fall back to all candidates.
export const cellWGSL = `
fn cellIndex(cell:vec3i)->u32{return u32(cell.x+16*cell.y+256*cell.z);}
`
export function clusters3D(
  device: GPUDevice,
  resources: Resources3D,
  lights: { data: Float32Array<ArrayBuffer>; caps: typeof modernTiers3D.low },
) {
  const { data, caps } = lights
  function allocate(size: number, usage: number) {
    return resources.keep(device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST }), size, (value) =>
      value.destroy(),
    )
  }
  const uniform = allocate(data.byteLength, GPUBufferUsage.UNIFORM)
  const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer: uniform } }]
  const upload = () => device.queue.writeBuffer(uniform, 0, data)
  if (!caps.clustered) return { entries, begin: upload }
  const words = Math.ceil(caps.lights / 32)
  const grid = allocate(4096 * words * 4, GPUBufferUsage.STORAGE)
  entries.push({ binding: 1, resource: { buffer: grid } })
  const code = assignmentWGSL(caps.lights)
  const pipeline = device.createComputePipeline({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code }) },
  })
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries })
  function begin(encoder: GPUCommandEncoder) {
    upload()
    const pass = encoder.beginComputePass({ label: 'light-clusters' })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(4, 4, 4)
    pass.end()
  }
  return { entries, begin }
}
declare const GPUBufferUsage: Record<'UNIFORM' | 'STORAGE' | 'COPY_DST', number>
export function assignmentWGSL(limit: number) {
  const words = Math.ceil(limit / 32)
  return `
 @group(0) @binding(0) var<uniform> lights:array<vec4f,${21 + limit * 2}>;
 @group(0) @binding(1) var<storage,read_write> grid:array<u32>;
 ${cellWGSL}
 @compute @workgroup_size(4,4,4) fn assign(@builtin(global_invocation_id) id:vec3u){
 let centre=vec3f(id)*2.-15.+lights[20].xyz;
 let offset=cellIndex(vec3i(id))*${words}u;
 for(var word=0u;word<${words}u;word++){
 var mask=0u;
 for(var i=word*32u;i<min((word+1u)*32u,u32(lights[0].w));i++){
 let point=lights[21u+i*2u];
 let delta=max(abs(point.xyz-centre)-1.,vec3f(0));
 if(dot(delta,delta)<point.w*point.w){mask|=1u<<(i%32u);}
 }
 grid[offset+word]=mask;
 }
 }`
}
