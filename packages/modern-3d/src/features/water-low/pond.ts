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
vec3 displace(vec2 uv){
 vec3 p=d[8].xyz+vec3(uv.x*d[7].y,0.,uv.y*d[7].z);
 vec2 edge=min(uv,1.-uv)*d[7].yz;
 float fade=smoothstep(0.,.22,min(edge.x,edge.y));
 vec2 q=p.xz-d[6].zw*d[6].y;
 return p+fade*(wave(q,vec2(.8,.6),6.,.026)+wave(q,vec2(-.6,.8),11.,.014));
}`
export const pondVertexWGSL = `
fn wave(p:vec2f,dir:vec2f,k:f32,amplitude:f32)->vec3f{
 let phase=k*dot(p,dir)-sqrt(9.81*k)*d[6].y;
 return amplitude*vec3f(dir.x*cos(phase),sin(phase),dir.y*cos(phase));
}
fn displace(uv:vec2f)->vec3f{
 let p=d[8].xyz+vec3f(uv.x*d[7].y,0.,uv.y*d[7].z);
 let edge=min(uv,1.-uv)*d[7].yz;
 let fade=smoothstep(0.,.22,min(edge.x,edge.y));
 let q=p.xz-d[6].zw*d[6].y;
 return p+fade*(wave(q,vec2f(.8,.6),6.,.026)+wave(q,vec2f(-.6,.8),11.,.014));
}`

// The two directions are orthogonal, so the Gerstner tangent slopes separate.
export const pondGLSL = `
vec2 slope(vec2 q,vec2 dir,float k,float amplitude){
 float phase=k*dot(q,dir)-sqrt(9.81*k)*d[6].y;
 float steepness=k*amplitude;
 return dir*steepness*cos(phase)/(1.-steepness*sin(phase));
}
vec3 pond(vec2 uv,vec3 p){
 vec2 edge=min(uv,1.-uv)*d[7].yz;
 float shore=min(edge.x,edge.y);
 float fade=smoothstep(0.,.22,shore);
 vec2 q=p.xz-d[6].zw*d[6].y;
 vec2 gradient=fade*(slope(q,vec2(.8,.6),6.,.026)+slope(q,vec2(-.6,.8),11.,.014));
 vec3 n=normalize(vec3(-gradient.x,1.,-gradient.y));
 float foam=1.-smoothstep(.01,.06,shore+.008*sin(31.*q.x+23.*q.y));
 float depth=d[7].x*fade;
 vec3 sun=lights[1].rgb*sunlight(p,vec3(0.,1.,0.));
 vec3 diffuse=vec3(.14,.2,.27)+sun*max(0.,lights[0].y);
 vec3 view=normalize(d[9].xyz-p);
 float glint=pow(max(0.,dot(reflect(-view,n),lights[0].xyz)),108.);
 float fresnel=.04+.8*pow(1.-clamp(dot(view,n),0.,1.),5.);
 vec3 water=mix(vec3(.15,.53,.51),vec3(.01,.13,.21),1.-exp(-depth*3.));
 vec3 sky=mix(water,vec3(.46,.71,.94),fresnel);
 return mix(sky*diffuse+sun*glint*3.,diffuse*.92,foam);
}`
export const pondWGSL = pondGLSL
  .replace(
    'vec2 slope(vec2 q,vec2 dir,float k,float amplitude)',
    'fn slope(q:vec2f,dir:vec2f,k:f32,amplitude:f32)->vec2f',
  )
  .replace('vec3 pond(vec2 uv,vec3 p)', 'fn pond(uv:vec2f,p:vec3f)->vec3f')
  .replaceAll(/(float|vec[23]) (\w+)=/g, 'let $2=')
  .replaceAll('vec3(', 'vec3f(')
  .replaceAll('vec2(', 'vec2f(')
