import { type Vector3D, subtract3D, length3D } from '@automataframework/core'

export type Detail3D = {
  id: string
  size: number[]
  budget: { limits: { far: number } }
  impostor: { directions: Vector3D[]; span: number; side: number }
}
export function selectDetail3D(model: Detail3D, eye: Vector3D, base: Vector3D) {
  const { id, size, budget } = model
  const center = { ...base, y: base.y + size[1]! / 2 }
  const distance = length3D(subtract3D(eye, center))
  const level = distance <= budget.limits.far * 0.5 ? 'lod0' : 'lod1'
  return { level, asset: id + '-' + level, position3D: base }
}
export function cardVertices3D({ side, span }: Detail3D['impostor'], view: number) {
  const vertex = (u: number, v: number) => [
    (u - 0.5) * span,
    (0.5 - v) * span,
    0,
    0,
    0,
    1,
    ((view % 4) * 128 + u * side) / 512,
    (Math.floor(view / 4) * 128 + v * side) / 512,
    1,
    1,
    1,
  ]
  const first = vertex(0, 0),
    opposite = vertex(1, 1)
  return new Float32Array([...first, ...vertex(0, 1), ...opposite, ...opposite, ...vertex(1, 0), ...first])
}
export const cardProgram3D = {
  pass: 'mesh' as const,
  vertex: `layout(location=0) in vec3 position;
 layout(location=2) in vec2 coordinates;
 uniform vec4 data[10];out vec2 uv;
 void main(){uv=coordinates;gl_Position=mat4(data[0],data[1],data[2],data[3])*vec4(position,1.);}`,
  fragment: `uniform vec4 data[10];uniform sampler2D image;in vec2 uv;
 layout(location=0) out vec4 colour;layout(location=1) out uint owner;
 void main(){colour=texture(image,uv);if(colour.a<.5)discard;colour.a=1.;owner=uint(data[8].w);}`,
  wgsl: `@group(0) @binding(0) var<uniform> data:array<vec4f,10>;
 @group(0) @binding(1) var image:texture_2d<f32>;
 @group(0) @binding(2) var filtering:sampler;
 struct Vertex{@builtin(position) position:vec4f,@location(0) uv:vec2f}
 @vertex fn vertex(@location(0) p:vec3f,@location(2) uv:vec2f)->Vertex{
 return Vertex(mat4x4f(data[0],data[1],data[2],data[3])*vec4f(p,1.),uv);}
 struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
 @fragment fn fragment(point:Vertex)->Result{
 let c=textureSample(image,filtering,point.uv);if(c.a<.5){discard;}
 return Result(vec4f(c.rgb,1.),u32(data[8].w));}`,
}

export function detailAssets3D({ id }: Detail3D, root: string) {
  return ['lod0', 'lod1'].map((name) => ({
    kind: 'model3D' as const,
    id: id + '-' + name,
    path: root + name + '.glb',
    surface: 'mesh' as const,
  }))
}
export function boxEdges3D(size: number[], base: Vector3D, thickness = 0.025) {
  const edges = []
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const offset = size.map((length, i) => (i === axis ? 0 : (length * (i === (axis + 1) % 3 ? a : b)) / 2))
        const edge = size.map((length, i) => (i === axis ? length + thickness : thickness))
        edges.push({
          position3D: { x: base.x + offset[0]!, y: base.y + size[1]! / 2 + offset[1]!, z: base.z + offset[2]! },
          scale3D: { x: edge[0]!, y: edge[1]!, z: edge[2]! },
        })
      }
  return edges
}
