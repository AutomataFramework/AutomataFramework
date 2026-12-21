import type { Vector3D } from '@automataframework/core'
export type ContactPool3D = { position3D: Vector3D; radius: number; strength: number; aspect?: number }
export const contactVectors = 32
export function packContacts(data: Float32Array, pools: readonly ContactPool3D[] = []) {
  let offset = data.length - contactVectors * 4
  data.fill(0, offset)
  for (const {
    position3D: { x, y, z },
    radius,
    strength,
    aspect = 1.2,
  } of pools) {
    if (radius <= 0 || strength <= 0) continue
    data.set([x, y, z, radius, strength, aspect], offset)
    offset += 8
    if (offset === data.length) break
  }
}
export function contactShader(start: number, gl = false) {
  const shader = `
 float contact(vec3 p,vec3 n){
 float darkness=0.;
 for(int i=${start};i<${start + contactVectors};i+=2){
 vec4 pool=lights[i];
 if(pool.w<=0.){break;}
 vec3 delta=p-pool.xyz;
 vec2 local=delta.xz*vec2(1.,lights[i+1].y)/pool.w;
 float edge=max(0.,1.-dot(local,local));
 float lift=delta.y/.024;
 darkness+=lights[i+1].x*edge*edge/(1.+lift*lift);
 }
 return 1.-min(.42,darkness)*max(0.,n.y);
 }`
  return gl
    ? shader
    : shader
        .replace('float contact(vec3 p,vec3 n)', 'fn contact(p:vec3f,n:vec3f)->f32')
        .replace('float darkness', 'var darkness')
        .replace('int i', 'var i')
        .replaceAll(/(vec[234]|float) (\w+)=/g, 'let $2=')
        .replace('vec2(', 'vec2f(')
}

// Shell UVs are in metres. The narrow receiver strip closes the gap left by the shadow bias.
export function shellEdges(uv: Float32Array, data: Float32Array) {
  let left = Infinity,
    bottom = Infinity,
    right = -Infinity,
    top = -Infinity
  for (let i = 0; i < uv.length; i += 2) {
    left = Math.min(left, uv[i]!)
    right = Math.max(right, uv[i]!)
    bottom = Math.min(bottom, uv[i + 1]!)
    top = Math.max(top, uv[i + 1]!)
  }
  data.set([left, bottom], 28)
  data.set([right, top], 32)
}
