export type Targets3D = { width: number; height: number; colour: Uint8Array; depth: Float32Array; owner: Uint16Array }
export type GeometryDescription3D = {
  vertices: Float32Array<ArrayBuffer>
  skin?: Float32Array<ArrayBuffer>
  texture?: Texture3D
  program?: Program3D
}
export type TextureSource3D = {
  width: number
  height: number
  wrapS?: number
  wrapT?: number
  bytes: Uint8Array<ArrayBuffer>
}
export type ProgramSource3D = {
  skinned?: boolean
  vertex: string
  fragment: string
  wgsl: string
  pass: 'splat' | 'mesh' | 'write' | 'pack' | 'present'
}
export type Geometry3D = GeometryDescription3D
export type Program3D = ProgramSource3D
export type Texture3D = TextureSource3D
export type LookUniforms3D = { near: number; far: number; values?: Float32Array | undefined }
// The first ten vectors retain the original surface layout. Four hold the world matrix,
// then sun RGB and mode (u32), eye and shine, and three vectors per lamp.
export const drawFloats3D = 112
export function drawMode3D(uniforms: Float32Array) {
  return new Uint32Array(uniforms.buffer, uniforms.byteOffset + 59 * 4, 1)
}
export function geometryRadius3D() {
  const cache = new WeakMap<Geometry3D, number>()
  return (geometry: Geometry3D) => {
    const saved = cache.get(geometry)
    if (saved !== undefined) return saved
    const { vertices, program } = geometry
    let squared = 0
    for (let index = 0; index < vertices.length; index += program?.pass === 'splat' ? 16 : 11) {
      squared = Math.max(squared, vertices[index]! ** 2 + vertices[index + 1]! ** 2 + vertices[index + 2]! ** 2)
    }
    const radius = Math.sqrt(squared)
    cache.set(geometry, radius)
    return radius
  }
}
export type ModernUniforms3D = { lamps: Float32Array; sunlight: number[]; shine: number }
export type Batch3D = {
  geometry: Geometry3D
  joints?: Float32Array<ArrayBuffer> | undefined
  uniforms: Float32Array<ArrayBuffer>
}
export type SurfaceFrame3D = { background: number[]; program: Program3D; draws: Batch3D[] }
export type GraphicsBackend3D = {
  name: 'webgpu' | 'webgl2'
  resize(width: number, height: number): void
  createGeometry(description: GeometryDescription3D): Geometry3D
  createTexture(source: TextureSource3D): Texture3D
  createProgram(source: ProgramSource3D): Program3D
  drawSurfaces(frame: SurfaceFrame3D): void
  drawLook(program: Program3D, uniforms: LookUniforms3D): void
  readTargets(): Promise<Targets3D>
  readFrame(): Promise<Uint8Array>
  writeTargets(targets: Targets3D): void
  release(): void
}

export function unpack3D(bytes: Uint8Array) {
  const depth = new Float32Array(bytes.length / 4)
  for (let index = 0; index < depth.length; index++) {
    const start = index * 4
    depth[index] = (bytes[start]! + 256 * bytes[start + 1]! + 65536 * bytes[start + 2]!) / 16777215
  }
  return depth
}

// Upload one point per pixel. Both depth formats accept fragment writes, including a far-plane clear.
export function points3D({ width, height, colour, depth, owner }: Targets3D) {
  const vertices = new Float32Array(width * height * 6)
  for (let index = 0; index < depth.length; index++) {
    for (let channel = 0; channel < 4; channel++) vertices[index * 6 + channel] = colour[index * 4 + channel]! / 255
    vertices[index * 6 + 4] = depth[index]!
    vertices[index * 6 + 5] = owner[index]!
  }
  return { vertices }
}
export const write3D: ProgramSource3D = {
  pass: 'write',
  vertex: `
 layout(location=0) in vec3 first; layout(location=1) in vec3 second;
 uniform vec2 size;
 out vec4 colour; flat out uint owner;
 void main(){
 int width=int(size.x);
 vec2 pixel=vec2(gl_VertexID%width,gl_VertexID/width);
 gl_Position=vec4(((pixel+0.5)/size*2.-1.)*vec2(1,-1),second.y*2.-1.,1.);
 gl_PointSize=1.;
 colour=vec4(first,second.x);owner=uint(second.z);
 }`,
  fragment: `
 in vec4 colour;flat in uint owner;
 layout(location=0) out vec4 result;layout(location=1) out uint label;
 void main(){result=colour;label=owner;}`,
  wgsl: `
 struct Point { @builtin(position) position:vec4f,@location(0) colour:vec4f,@location(1) @interpolate(flat) owner:u32 }
 @group(0) @binding(0) var<uniform> size:vec2f;
 @vertex fn vertex(@builtin(vertex_index) index:u32,@location(0) first:vec3f,@location(1) second:vec3f)->Point{
 let width=u32(size.x);
 let pixel=vec2f(f32(index%width),f32(index/width));
 return Point(vec4f(((pixel+0.5)/size*2.-1.)*vec2f(1,-1),second.y,1.),vec4f(first,second.x),u32(second.z));
 }
 struct Result { @location(0) colour:vec4f,@location(1) owner:u32 }
 @fragment fn fragment(point:Point)->Result{return Result(point.colour,point.owner);}`,
}
export const screen3D = {
  vertex: `void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
  wgsl: `@vertex fn vertex(@builtin(vertex_index) index:u32)->@builtin(position) vec4f{
 return vec4f(select(-1.,3.,index==1u),select(-1.,3.,index==2u),0.,1.);
 }`,
}
export const pack3D: ProgramSource3D = {
  pass: 'pack',
  vertex: screen3D.vertex,
  fragment: `uniform highp sampler2D depthTarget;
 out vec4 result;
 void main(){
 uint packedDepth=uint(round(texelFetch(depthTarget,ivec2(gl_FragCoord.xy),0).r*16777215.));
 result=vec4(uvec3(packedDepth,packedDepth>>8,packedDepth>>16)&255u,255u)/255.;
 }`,
  wgsl:
    screen3D.wgsl +
    `
 @group(0) @binding(0) var depthTarget:texture_depth_2d;
 @fragment fn fragment(@builtin(position) point:vec4f)->@location(0) vec4f{
 let depth=u32(round(textureLoad(depthTarget,vec2i(point.xy),0)*16777215.));
 return vec4f(vec3f(vec3u(depth,depth>>8u,depth>>16u)&vec3u(255u))/255.,1.);
 }`,
}
