import { retroGLSL, retroWGSL } from '../light-shaders/retro.ts'
import { skinGLSL, skinWGSL, skinInputs, attributes3D } from '../skin-shaders/skin.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import type { GraphicsBackend3D, ProgramSource3D } from '../backend/backend.ts'
import type { Splats3D } from '../gltf-splats/read.ts'
import { compose3D, multiply3D } from '../maths/matrix.ts'
import { type Surface3D, place3D } from '../surfaces/surfaces.ts'

// Store the shortest axis first. The other two define its facing in the projected image.
function instances({
  count,
  positions,
  scales,
  rotations,
  colours,
  opacity,
  matrix,
}: {
  count: number
  matrix: Splats3D['matrix']
  positions: ArrayLike<number>
  rotations: ArrayLike<number>
  scales: ArrayLike<number>
  colours: number[] | Float32Array
  opacity: ArrayLike<number>
}) {
  const vertices = new Float32Array(count * 16)
  for (let index = 0; index < count; index++) {
    const start = index * 16
    const vector = (values: ArrayLike<number>, offset = index * 3) => ({
      x: values[offset]!,
      y: values[offset + 1]!,
      z: values[offset + 2]!,
    })
    const { x, y, z } = vector(rotations, index * 4)
    const w = rotations[index * 4 + 3]!
    const magnitude = Math.sqrt(x * x + y * y + z * z + w * w)
    const rotation = magnitude ? { x: x / magnitude, y: y / magnitude, z: z / magnitude, w: w / magnitude } : undefined
    const axes = multiply3D(matrix, compose3D(vector(positions), rotation, vector(scales)))
    const squaredLength = (offset: number) => axes[offset]! ** 2 + axes[offset + 1]! ** 2 + axes[offset + 2]! ** 2
    let shortest = 0
    for (const offset of [4, 8]) if (squaredLength(offset) < squaredLength(shortest) * 0.99999) shortest = offset
    vertices.set(axes.subarray(12, 15), start)
    for (let axis = 0; axis < 3; axis++) {
      const offset = (shortest + 4 * axis) % 12
      vertices.set(axes.subarray(offset, offset + 3), start + 3 + axis * 3)
    }
    vertices.set(colours.slice(index * 3, index * 3 + 3), start + 12)
    vertices[start + 15] = opacity[index]!
  }
  return vertices
}

// Differentiate the perspective divide along each axis. A Cholesky factor of
// the projected covariance maps the unit circle to the screen ellipse.
function source(skinned: boolean, fading = false): ProgramSource3D {
  // The opaque Gaussian reaches half maximum at sqrt(2 ln 2). Skinned splats use a unit smoothstep.
  const extent = skinned ? '1.0' : '1.18'
  const variance = skinned ? 'projected+pixel*pixel' : 'max(projected,pixel*pixel)'
  return {
    ...(fading ? {} : { faded: source(skinned, true) }),
    skinned,
    pass: 'splat',
    vertex: `invariant gl_Position;
${skinned ? skinGLSL : ''}
 layout(location=0) in vec3 centre;
 layout(location=1) in vec3 rawa;
 layout(location=2) in vec3 rawb;
 layout(location=3) in vec3 rawc;
 layout(location=4) in vec4 tint;
 layout(location=5) in vec2 corner;
 uniform vec4 data[10];
 ${retroGLSL}
 out vec2 local;out vec4 pigment;out float lit;
 vec2 slope(vec4 d,vec2 ndc){return d.xy-ndc*d.w;}
 void main(){
 ${
   skinned
     ? `mat4 skin=skinMatrix(joints,weights); vec3 a=mat3(skin)*rawa,b=mat3(skin)*rawb,c=mat3(skin)*rawc; vec3 temp;
 if(dot(b,b)<dot(a,a)&&dot(b,b)<=dot(c,c)){temp=a;a=b;b=c;c=temp;}
 else if(dot(c,c)<dot(a,a)){temp=c;c=b;b=a;a=temp;}`
     : 'vec3 a=rawa,b=rawb,c=rawc;'
 }
 mat4 m=mat4(data[0],data[1],data[2],data[3]);
 vec4 p=m*${skinned ? 'skin*' : ''}vec4(centre,1.);
 if(p.w<=0.12||p.z< -p.w||any(greaterThan(abs(p.xy),vec2(1.35*p.w)))){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 ndc=clamp(p.xy/p.w,vec2(-1.35),vec2(1.35));
 vec2 u=slope(m*vec4(a,0.),ndc),v=slope(m*vec4(b,0.),ndc),w=slope(m*vec4(c,0.),ndc);
 vec3 x=vec3(u.x,v.x,w.x),y=vec3(u.y,v.y,w.y);
 float cap=.35*p.w/${extent};
 vec2 pixel=min(data[7].zw*p.w,vec2(cap));
 float xx=dot(x,x); float yy=dot(y,y); float xy=dot(x,y);
 float largest=.5*(xx+yy+length(vec2(xx-yy,2.*xy)));
 float gain=clamp((cap*cap-max(pixel.x*pixel.x,pixel.y*pixel.y))/max(largest,1e-20),0.,1.);
 vec2 projected=vec2(xx,yy)*gain;
 vec2 variance=${variance};
 float l=sqrt(variance.x);
 float k=xy*gain/max(l,1e-8);
 local=corner*${extent};
 vec2 delta=vec2(l*local.x,k*local.x+sqrt(max(0.,variance.y-k*k))*local.y);
 gl_Position=p+vec4(delta,0.,0.);
 vec3 axis=dot(a,a)>0.?a:cross(b,c);
 vec3 n=mat3(data[4].xyz,data[5].xyz,data[6].xyz)*axis;
 if(dot(n,n)>0.)n=normalize(n);
 if(v.x*w.y<v.y*w.x)n=-n;
 lit=retroLit(n,data[9],data[7].xy);
 pigment=tint;
 }`,
    fragment: `${fading ? 'uniform highp sampler2D sceneDepth;' : ''}

 uniform vec4 data[10];
 in vec2 local;in vec4 pigment;in float lit;
 layout(location=0) out vec4 colour;layout(location=1) out uint owner;
 void main(){
 ${fading ? 'if(gl_FragCoord.z>=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).r) discard;' : ''}
 float radius=dot(local,local);
 if(${skinned ? '(1.-smoothstep(0.5,1.,radius))*pigment.a<0.08' : 'pigment.a*exp(-0.5*radius)<0.5'})discard;
 colour=vec4(pigment.rgb*data[8].rgb,lit);owner=uint(data[8].w);
 }`,
    wgsl: `${skinned ? skinWGSL : ''}
 ${retroWGSL}
 struct Draw{transform:mat4x4f,normals:mat4x4f,colour:vec4f,light:vec4f}
 @group(0) @binding(0) var<uniform> data:Draw;
 struct Vertex{@invariant @builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) pigment:vec4f,@location(2) lit:f32}
 fn slope(d:vec4f,ndc:vec2f)->vec2f{return d.xy-ndc*d.w;}
 @vertex fn vertex(${skinned ? skinInputs : ''}@builtin(vertex_index) index:u32,@location(0) centre:vec3f,@location(1) rawa:vec3f,
 @location(2) rawb:vec3f,@location(3) rawc:vec3f,@location(4) tint:vec4f)->Vertex{
 ${
   skinned
     ? `let skin=skinMatrix(joints,weights); var a=(skin*vec4f(rawa,0.)).xyz; var b=(skin*vec4f(rawb,0.)).xyz; var c=(skin*vec4f(rawc,0.)).xyz; var temp:vec3f;
 if(dot(b,b)<dot(a,a)&&dot(b,b)<=dot(c,c)){temp=a;a=b;b=c;c=temp;}
 else if(dot(c,c)<dot(a,a)){temp=c;c=b;b=a;a=temp;}`
     : 'let a=rawa;let b=rawb;let c=rawc;'
 }
 let m=data.transform;
 let p=m*${skinned ? 'skin*' : ''}vec4f(centre,1.);
 if(p.w<=0.12||p.z<0.||any(abs(p.xy)>vec2f(1.35*p.w))){return Vertex(vec4f(2.,2.,2.,1.),vec2f(0.),vec4f(0.),0.);}
 let ndc=clamp(p.xy/p.w,vec2f(-1.35),vec2f(1.35));
 let u=slope(m*vec4f(a,0.),ndc);
 let v=slope(m*vec4f(b,0.),ndc);
 let w=slope(m*vec4f(c,0.),ndc);
 let x=vec3f(u.x,v.x,w.x);
 let y=vec3f(u.y,v.y,w.y);
 let cap=.35*p.w/${extent};
 let pixel=min(data.normals[3].zw*p.w,vec2f(cap));
 let xx=dot(x,x); let yy=dot(y,y); let xy=dot(x,y);
 let largest=.5*(xx+yy+length(vec2f(xx-yy,2.*xy)));
 let gain=clamp((cap*cap-max(pixel.x*pixel.x,pixel.y*pixel.y))/max(largest,1e-20),0.,1.);
 let projected=vec2f(xx,yy)*gain;
 let variance=${variance};
 let l=sqrt(variance.x);
 let k=xy*gain/max(l,1e-8);
 let local=vec2f(f32(index&1u),f32(index>>1u))*${skinned ? '2.' : '2.36'}-vec2f(${extent});
 let delta=vec2f(l*local.x,k*local.x+sqrt(max(0.,variance.y-k*k))*local.y);
 let axis=select(cross(b,c),a,dot(a,a)>0.);
 var n=(data.normals*vec4f(axis,0.)).xyz;
 if(dot(n,n)>0.){n=normalize(n);}
 if(v.x*w.y<v.y*w.x){n=-n;}
 let lit=retroLit(n,data.light,data.normals[3].xy);
 return Vertex(p+vec4f(delta,0.,0.),local,tint,lit);
 }
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 ${fading ? '@group(0) @binding(4) var sceneDepth:texture_depth_2d;' : ''}
 @fragment fn fragment(point:Vertex)->Result{
 ${fading ? 'if(point.position.z>=textureLoad(sceneDepth,vec2i(point.position.xy),0)){discard;}' : ''}
 let radius=dot(point.local,point.local);
 if(${skinned ? '(1.-smoothstep(0.5,1.,radius))*point.pigment.a<0.08' : 'point.pigment.a*exp(-0.5*radius)<0.5'}){discard;}
 return Result(vec4f(point.pigment.rgb*data.colour.rgb,point.lit),u32(data.colour.w));
 }`,
  }
}
const shaders = source(false),
  animated = source(true)
export function splatSurface3D(backend: GraphicsBackend3D) {
  const program = backend.createProgram(shaders)
  const surface: Surface3D = {
    name: 'splat',
    program,
    prepare: (vertices) => backend.createGeometry({ vertices, program }),
    draw: place3D,
  }
  function prepareSkin(points: Splats3D, skin: Skin3D['primitives'][number]) {
    return backend.createGeometry({
      vertices: instances(points),
      program: backend.createProgram(animated),
      skin: attributes3D(skin),
    })
  }
  return { ...surface, prepareSkin, prepareModel: (points: Splats3D) => surface.prepare(instances(points)) }
}

export const animatedCloud3D = animated
export function cloudVertices3D({
  positions,
  rotations,
  scales,
  opacity,
  colors,
}: {
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  colors: Uint8Array
}) {
  const count = opacity.length
  const channels = colors.length / count
  const colours = new Float32Array(count * 3)
  for (let point = 0; point < count; point++)
    for (let channel = 0; channel < 3; channel++)
      colours[point * 3 + channel] = colors[point * channels + channel]! / 255
  return instances({ positions, rotations, scales, opacity, colours, count, matrix: compose3D({ x: 0, y: 0, z: 0 }) })
}
