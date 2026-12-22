import type { Vector3D } from '@automataframework/core'
import { uniforms3D, type Command3D, type Shader3D, resultGLSL } from '../scene-shaders/scene.ts'

function seeds() {
  let state = 12851
  return Float32Array.from({ length: 3100 * 4 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  })
}
const shader: Shader3D = {
  layout: { widths: [4], instances: true },
  vertex: `
  layout(location=0) in vec4 seed;
  out vec3 world; out float opacity;
  void main(){
    float tip=float(gl_VertexID/2);
    vec2 centre=d[4].xz;
    vec2 ground=centre+18.*(fract(seed.xz-centre/18.)-.5);
    float height=d[4].y+10.*(fract(seed.y-d[4].y/10.-d[4].w*(.858+.21*seed.w))-.5);
    world=vec3(ground.x,height+.15*tip,ground.y);
    gl_Position=mat4(d[0],d[1],d[2],d[3])*vec4(world,1.);
    gl_Position.x+=(float(gl_VertexID%2)-.5)*.003*gl_Position.w;
    opacity=(.32-.23*tip)*smoothstep(.45,1.6,gl_Position.w);
  }`,
  fragment: `${resultGLSL}
  in vec3 world; in float opacity;
  void main(){
    if(sheltered(world))discard;
    colour=vec4(.63,.82,1.,opacity);owner=0u;
  }`,
  wgsl: `
  struct Drop{@builtin(position) clip:vec4f,@location(0) world:vec3f,@location(1) opacity:f32}
  @vertex fn vertex(@location(0) seed:vec4f,@builtin(vertex_index) index:u32)->Drop{
    let tip=f32(index/2u);
    let centre=d[4].xz;
    let ground=centre+18.*(fract(seed.xz-centre/18.)-.5);
    let height=d[4].y+10.*(fract(seed.y-d[4].y/10.-d[4].w*(.858+.21*seed.w))-.5);
    let world=vec3f(ground.x,height+.15*tip,ground.y);
    var clip=mat4x4f(d[0],d[1],d[2],d[3])*vec4f(world,1.);
    clip.x+=(f32(index%2u)-.5)*.003*clip.w;
    return Drop(clip,world,(.32-.23*tip)*smoothstep(.45,1.6,clip.w));
  }
  @fragment fn fragment(drop:Drop)->Result{
    if(sheltered(drop.world)){discard;}
    return Result(vec4f(.63,.82,1.,drop.opacity),0u);
  }`,
}
let particles: ReturnType<typeof seeds> | undefined
export function rain3D(projection: Float32Array, eye: Vector3D, time: number): Command3D {
  const data = uniforms3D()
  data.set(projection)
  data.set([eye.x, eye.y, eye.z, time], 16)
  return { shader, vertices: (particles ??= seeds()), data, blend: true, unlit: true }
}
