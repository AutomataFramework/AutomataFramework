export type Water3D = {
  bounds: [number, number, number, number]
  height: number
  flow?: [number, number]
  depth?: number
}
export function pond3D(water: Water3D) {
  const [left, near, right, far] = water.bounds
  const grid = 48
  const vertices = new Float32Array(grid * grid * 6 * 17)
  let offset = 0
  for (let y = 0; y < grid; y++)
    for (let x = 0; x < grid; x++) {
      for (const corner of [0, 1, 2, 2, 1, 3]) {
        const u = (x + (corner & 1)) / grid,
          v = (y + (corner >> 1)) / grid
        vertices.set(
          [left + (right - left) * u, water.height, near + (far - near) * v, 0, 1, 0, 1, 0, 0, u, v, 0, 0, 1, 0, 0, 0],
          offset,
        )
        offset += 17
      }
    }
  return vertices
}
export const pondVertexGLSL = `
vec3 wave(vec2 p,vec2 dir,float k,float amplitude){
 float phase=k*dot(p,dir)-sqrt(9.81*k)*d[6].y;
 return amplitude*vec3(dir.x*cos(phase),sin(phase),dir.y*cos(phase));
}
vec3 displace(vec3 p){
 vec2 q=p.xz-d[6].zw*d[6].y;
 return p+wave(q,vec2(.8,.6),6.,.026)+wave(q,vec2(-.6,.8),11.,.014);
}`
export const pondVertexWGSL = `
fn wave(p:vec2f,dir:vec2f,k:f32,amplitude:f32)->vec3f{
 let phase=k*dot(p,dir)-sqrt(9.81*k)*d[6].y;
 return amplitude*vec3f(dir.x*cos(phase),sin(phase),dir.y*cos(phase));
}
fn displace(p:vec3f)->vec3f{
 let q=p.xz-d[6].zw*d[6].y;
 return p+wave(q,vec2f(.8,.6),6.,.026)+wave(q,vec2f(-.6,.8),11.,.014);
}`
export const pondGLSL = `
vec3 pond(vec2 uv,vec3 p){
 vec2 edge=min(uv,1.-uv);
 float depth=d[7].x*smoothstep(0.,.22,min(edge.x,edge.y));
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 float foam=1.-smoothstep(.025,.1,depth+.035*sin(40.*p.x+25.*p.z+d[6].y*3.));
 vec3 water=mix(vec3(.19,.62,.57),vec3(.01,.13,.21),1.-exp(-depth*3.));
 return mix(water+pow(1.-abs(n.y),2.)+max(0.,n.x)*.52,vec3(1.),foam);
}`
export const pondWGSL = `
fn pond(uv:vec2f,p:vec3f)->vec3f{
 let edge=min(uv,1.-uv);
 let depth=d[7].x*smoothstep(0.,.22,min(edge.x,edge.y));
 let n=normalize(cross(dpdx(p),dpdy(p)));
 let foam=1.-smoothstep(.025,.1,depth+.035*sin(40.*p.x+25.*p.z+d[6].y*3.));
 let water=mix(vec3f(.19,.62,.57),vec3f(.01,.13,.21),1.-exp(-depth*3.));
 return mix(water+pow(1.-abs(n.y),2.)+max(0.,-n.x)*.52,vec3f(1.),foam);
}`
