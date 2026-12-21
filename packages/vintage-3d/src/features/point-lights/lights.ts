import { occlusionGLSL, occlusionWGSL } from '../occlusion/shaders.ts'
import { dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { PointLight3D } from '../settings/settings.ts'

export function packLights3D(lights: readonly PointLight3D[], focus: Vector3D, time: number, lessMotion = false) {
  const active = lights.filter((light) => light.strength > 0 && light.radius > 0)
  const ranked = active.map((light, index) => {
    const delta = subtract3D(light.position3D, focus)
    return { light, index, id: light.id ?? '', distance: dot3D(delta, delta) }
  })
  ranked.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.index - b.index))
  const data = new Float32Array(96 * 4)
  for (const [index, { light }] of ranked.slice(0, 32).entries()) {
    const { position3D, radius, colour, cone, flicker } = light
    const start = index * 12
    let strength = light.strength
    if (flicker && !lessMotion) {
      const phase = time * flicker.rate * 2 * Math.PI + flicker.seed
      strength *= Math.max(0, 1 + flicker.amplitude * Math.sin(phase))
    }
    data.set([position3D.x, position3D.y, position3D.z, radius, ...colour, strength], start)
    if (cone) {
      // Store the inner cosine in the axis length. A zero axis denotes a sphere.
      const { x, y, z } = normalize3D(cone.direction3D)
      const scale = 2 + cone.innerCos
      data.set([x * scale, y * scale, z * scale, cone.outerCos], start + 8)
    }
  }
  return data
}

// Scale RGB together. The peak stays linear up to the knee and approaches
// twice the knee smoothly, reserving headroom for sky and sun.

export const pointLightsGLSL = `${occlusionGLSL}
vec3 pointLights(vec3 world,vec3 n){
  vec3 total=vec3(0.);
  for(int i=0;i<96;i+=3){
    vec4 lamp=lights[i], power=lights[i+1], cone=lights[i+2];
    if(lamp.w<=0.)break;
    vec3 delta=lamp.xyz-world;
    float distanceToLight=length(delta);
    if(distanceToLight>=lamp.w||blocked(world+.002*n,lamp.xyz))continue;
    vec3 ray=delta/max(distanceToLight,0.00001);
    float falloff=1.-dot(delta,delta)/(lamp.w*lamp.w);
    float axis=length(cone.xyz);
    if(axis>0.)falloff*=smoothstep(cone.w,max(cone.w+0.00001,axis-2.),-dot(ray,cone.xyz)/axis);
    total+=power.rgb*power.w*falloff*falloff*(.72+.28*max(0.,ray.y))*(1.+max(0.,d[18].w-0.3)*2.1*falloff)*(.28+.72*max(0.,dot(n,ray)));
  }
  float peak=max(total.r,max(total.g,total.b));
  float knee=d[18].w; float ratio=knee/max(knee,peak);
  return total*(ratio*(2.-ratio));
}`

export const pointLightsWGSL = `${occlusionWGSL}
fn pointLights(world:vec3f,n:vec3f)->vec3f{
  var total=vec3f(0.);
  for(var i=0;i<96;i+=3){
    let lamp=lights[i];let power=lights[i+1];let cone=lights[i+2];
    if(lamp.w<=0.){break;}
    let delta=lamp.xyz-world;
    let distanceToLight=length(delta);
    if(distanceToLight>=lamp.w||blocked(world+.002*n,lamp.xyz)){continue;}
    let ray=delta/max(distanceToLight,0.00001);
    var falloff=1.-dot(delta,delta)/(lamp.w*lamp.w);
    let axis=length(cone.xyz);
    if(axis>0.){falloff*=smoothstep(cone.w,max(cone.w+0.00001,axis-2.),-dot(ray,cone.xyz)/axis);}
    total+=power.rgb*power.w*falloff*falloff*(.72+.28*max(0.,ray.y))*(1.+max(0.,d[18].w-0.3)*2.1*falloff)*(.28+.72*max(0.,dot(n,ray)));
  }
  let peak=max(total.r,max(total.g,total.b));
  let knee=d[18].w; let ratio=knee/max(knee,peak);
  return total*(ratio*(2.-ratio));
}`
