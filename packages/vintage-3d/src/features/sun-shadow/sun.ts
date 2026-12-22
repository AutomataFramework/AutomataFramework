import { cross3D, dot3D, normalize3D, type Vector3D } from '@automataframework/core'
import { daylight3D, type VintageSettings3D } from '../settings/settings.ts'
import { packLights3D, pointLightsGLSL, pointLightsWGSL } from '../point-lights/lights.ts'

export const resolution = 1024
export const lightVectors = 134
// The first contact pool uses x and y of its second vector. Reserve z for the scene index.
export const environmentFlag = 103 * 4 + 2

// The same signed clip coordinates drive sampling on both devices.
export function sunMatrix3D(direction: Vector3D, focus: Vector3D, radius: number) {
  const back = normalize3D(direction)
  const up = Math.abs(back.y) > 0.99 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
  const right = normalize3D(cross3D(up, back))
  const matrix = new Float32Array(16)
  for (const [row, axis] of [right, cross3D(back, right), back].entries()) {
    const scale = (row === 2 ? -0.5 : 1) / radius
    matrix[row] = axis.x * scale
    matrix[row + 4] = axis.y * scale
    matrix[row + 8] = axis.z * scale
    const offset = -dot3D(axis, focus) * scale
    matrix[row + 12] = Math.round(offset * (resolution / 2)) / (resolution / 2)
  }
  matrix[15] = 1
  return matrix
}

export function lighting3D(settings: VintageSettings3D, focus: Vector3D, time = settings.time?.() ?? 0) {
  const { sun, pointLights = [], lessMotion, contactPools = [], atmosphere } = settings
  const data = new Float32Array(lightVectors * 4)
  data.set(packLights3D(pointLights, focus, time, lessMotion))
  const direction = normalize3D(sun?.direction3D ?? { x: -0.58, y: 0.76, z: 0.45 })
  data.set(sunMatrix3D(direction, focus, sun?.shadowRadius ?? 8), 384)
  data.set([direction.x, direction.y, direction.z, sun?.strength ?? 0.43], 400)
  const tint = sun?.colour ?? [1, 0.92, 0.8]
  data.set(
    daylight3D[atmosphere].map((value, i) => value * tint[i]!),
    404,
  )
  data[407] = settings.ambientStrength ?? 1
  let start = 408
  for (const { position3D, radius, strength, aspect = 1 } of contactPools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([position3D.x, position3D.y, position3D.z, radius, Math.min(1, strength), aspect - 1], start)
    start += 8
    if (start === data.length) break
  }
  return data
}

export const lightingGLSL = `
uniform highp vec4 lights[${lightVectors}];
uniform highp sampler2D shadowMap;
${pointLightsGLSL}
float visibility(vec3 world,float cosine){
  vec3 p=(mat4(lights[96],lights[97],lights[98],lights[99])*vec4(world,1.)).xyz*0.5+0.5;
  if(any(greaterThan(abs(p-0.5),vec3(0.498))))return 1.;
  float depth=p.z-0.00015-0.0011*sqrt(max(0.,1.-cosine*cosine))/max(cosine,0.1);
  float sum=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    float sampleDepth=texelFetch(shadowMap,ivec2(p.xy*1024.)+ivec2(x,y),0).r;
    sum+=step(depth,sampleDepth);
  }
  return sum/9.;
}
vec3 illuminate(vec3 world,vec3 normal,vec3 ambient,float weight){
  vec3 n=normal/max(length(normal),0.000001);
  float cosine=max(0.,dot(n,lights[100].xyz));
  vec3 direct=lights[101].rgb*lights[100].w*cosine*weight*visibility(world,cosine);
  float contact=0.;
  for(int i=102;i<${lightVectors};i+=2){
    vec4 pool=lights[i];
    if(pool.w<=0.)break;
    vec3 delta=world-pool.xyz;
    vec2 local=delta.xz*vec2(1.,1.+lights[i+1].y)/pool.w;
    float edge=max(0.,1.-dot(local,local));
    float lift=delta.y/.024;
    contact+=lights[i+1].x*edge*edge/(1.+lift*lift);
  }
  return (ambient*lights[101].w+direct+pointLights(world,n))*(1.-min(.42,contact)*max(0.,n.y));
}`
export const lightingWGSL = `
@group(0) @binding(4) var<uniform> lights:array<vec4f,${lightVectors}>;
@group(0) @binding(5) var shadowMap:texture_depth_2d;
${pointLightsWGSL}
fn visibility(world:vec3f,cosine:f32)->f32{
  let p=(mat4x4f(lights[96],lights[97],lights[98],lights[99])*vec4f(world,1.)).xyz*0.5+0.5;
  if(any(abs(p-0.5)>vec3f(0.498))){return 1.;}
  let depth=p.z-0.00015-0.0011*sqrt(max(0.,1.-cosine*cosine))/max(cosine,0.1);
  var sum=0.;
  for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){
    let uv=vec2i(p.xy*1024.)+vec2i(x,y);
    let sampleDepth=textureLoad(shadowMap,vec2i(uv.x,1023-uv.y),0);
    sum+=step(depth,sampleDepth);
  }}
  return sum/9.;
}
fn illuminate(world:vec3f,normal:vec3f,ambient:vec3f,weight:f32)->vec3f{
  let n=normal/max(length(normal),0.000001);
  let cosine=max(0.,dot(n,lights[100].xyz));
  let direct=lights[101].rgb*lights[100].w*cosine*weight*visibility(world,cosine);
  var contact=0.;
  for(var i=102;i<${lightVectors};i+=2){
    let pool=lights[i];
    if(pool.w<=0.){break;}
    let delta=world-pool.xyz;
    let local=delta.xz*vec2f(1.,1.+lights[i+1].y)/pool.w;
    let edge=max(0.,1.-dot(local,local));
    let lift=delta.y/.024;
    contact+=lights[i+1].x*edge*edge/(1.+lift*lift);
  }
  return (ambient*lights[101].w+direct+pointLights(world,n))*(1.-min(.42,contact)*max(0.,n.y));
}`
