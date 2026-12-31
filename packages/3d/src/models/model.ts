import { rememberColours } from '../geometry/vertex-colour.ts'
import { readClips } from './clips.ts'
import { type Result, normalize3D, cross, dot, subtract3D } from '@automataframework/core'
import { type Matrix4, compose, multiply, transform } from '../geometry/matrix.ts'
import { container3D, required, ModelError } from '../glb/read.ts'
import { repeat, unsignedByte, unsignedShort, float32, indexFormats } from '../glb/constants.ts'
type Container = ReturnType<typeof container3D>
type Primitive = Container['source']['meshes'][number]['primitives'][number]
const vector = (values: number[], start = 0) => ({ x: values[start]!, y: values[start + 1]!, z: values[start + 2]! })
function normalMatrix(matrix: Matrix4) {
  const column = (offset: number) => ({ x: matrix[offset]!, y: matrix[offset + 1]!, z: matrix[offset + 2]! })
  const first = column(0),
    second = column(4),
    third = column(8)
  const columns = [cross(second, third), cross(third, first), cross(first, second)]
  const sign = Math.sign(dot(first, columns[0]!))
  return new Float32Array([...columns.flatMap(({ x, y, z }) => [x * sign, y * sign, z * sign, 0]), 0, 0, 0, 1])
}
function readMaterial({ source, views }: Container, slot?: number) {
  const settings = slot === undefined ? undefined : required(source.materials[slot]).pbrMetallicRoughness
  const factor = settings?.baseColorFactor ?? [1, 1, 1, 1]
  const base = settings?.baseColorTexture
  if (!base) return { factor }
  if (base.texCoord !== 0 || base.extensions?.KHR_texture_transform)
    throw new ModelError('needs untransformed TEXCOORD_0 coordinates')
  const texture = required(source.textures[base.index])
  const image = required(source.images[texture.source])
  const mimeType = image.mimeType
  if (mimeType !== 'image/png' && mimeType !== 'image/jpeg') throw new ModelError('needs an embedded PNG or JPEG')
  const sampler = texture.sampler === undefined ? undefined : required(source.samplers[texture.sampler])
  return {
    factor,
    texture: {
      index: base.index,
      mimeType,
      bytes: required(views[required(image.bufferView)]),
      wrapS: sampler?.wrapS ?? repeat,
      wrapT: sampler?.wrapT ?? repeat,
    },
  }
}
function triangle(
  container: Container,
  primitive: Primitive,
  matrix: Matrix4,
  mesh: Container['source']['meshes'][number],
) {
  const { source, accessor } = container
  const { attributes } = primitive
  if (primitive.extensions?.KHR_draco_mesh_compression) throw new ModelError('uses Draco compression')
  if (attributes.TEXCOORD_1 !== undefined) throw new ModelError('uses a second set of texture coordinates')
  const position = required(attributes.POSITION)
  const count = required(source.accessors[position]).count
  function attribute(slot: number, types: string[], formats = [float32]) {
    const entry = required(source.accessors[slot])
    if (
      entry.count !== count ||
      !types.includes(entry.type) ||
      !formats.includes(entry.componentType) ||
      (entry.componentType !== float32 && !entry.normalized)
    )
      throw new ModelError('has invalid vertex data')
    return accessor(slot)
  }
  if (attributes.JOINTS_0 !== undefined || attributes.WEIGHTS_0 !== undefined) {
    const slot = required(attributes.JOINTS_0)
    const joints = required(source.accessors[slot])
    if (
      joints.count !== count ||
      joints.type !== 'VEC4' ||
      joints.normalized ||
      ![unsignedByte, unsignedShort].includes(joints.componentType)
    )
      throw new ModelError('needs four joint indices per vertex')
    accessor(slot)
    attribute(required(attributes.WEIGHTS_0), ['VEC4'], [unsignedByte, unsignedShort, float32])
  }
  if ('_CLOTH_PARTICLES' in attributes || '_CLOTH_WEIGHTS' in attributes) {
    const slot = required(attributes['_CLOTH_PARTICLES'])
    const entry = required(source.accessors[slot])
    if (entry.type !== 'VEC4' || entry.componentType !== unsignedByte || entry.normalized || entry.count !== count)
      throw new ModelError('needs four particle indices per vertex')
    accessor(slot)
    attribute(required(attributes['_CLOTH_WEIGHTS']), ['VEC4'])
  }
  const region = attributes['_REGION']
  if (region !== undefined) {
    const entry = source.accessors[region]
    if (entry?.type !== 'SCALAR' || entry.componentType !== unsignedByte || entry.normalized || entry.count !== count)
      throw new ModelError('has invalid _REGION data')
  }
  const positions = attribute(position, ['VEC3']).slice()
  const normals = attributes.NORMAL === undefined ? [] : attribute(attributes.NORMAL, ['VEC3']).slice()
  const coordinates =
    attributes.TEXCOORD_0 === undefined
      ? []
      : attribute(attributes.TEXCOORD_0, ['VEC2'], [float32, unsignedByte, unsignedShort])
  const colours =
    attributes.COLOR_0 === undefined
      ? []
      : attribute(attributes.COLOR_0, ['VEC3', 'VEC4'], [float32, unsignedByte, unsignedShort])
  const morphs: Record<string, Float32Array> = Object.create(null)
  const extras = mesh.extras
  const names = extras && typeof extras === 'object' && 'targetNames' in extras ? extras.targetNames : undefined
  for (const [slot, target] of (primitive.targets ?? []).entries()) {
    if (target.POSITION === undefined) continue
    const name = Array.isArray(names) ? (names[slot] ?? String(slot)) : String(slot)
    if (typeof name !== 'string' || !name.trim() || Object.hasOwn(morphs, name))
      throw new ModelError('has invalid morph target names')
    const values = attribute(target.POSITION, ['VEC3'])
    const deltas = new Float32Array(values.length)
    for (let i = 0; i < values.length; i += 3) {
      const { x, y, z } = transform(matrix, vector(values, i), 0)
      deltas.set([x, y, z], i)
    }
    morphs[name] = deltas
  }
  const appearance = readMaterial(container, primitive.material)
  if (appearance.texture && !coordinates.length) throw new ModelError('needs TEXCOORD_0 for its texture')
  if (primitive.indices !== undefined) {
    const entry = required(source.accessors[primitive.indices])
    if (entry.type !== 'SCALAR' || entry.normalized || !indexFormats.includes(entry.componentType))
      throw new ModelError('has invalid triangle indices')
  }
  const indices =
    primitive.indices === undefined ? Array.from({ length: count }, (_, index) => index) : accessor(primitive.indices)
  if (indices.length % 3 || indices.some((index) => index >= count))
    throw new ModelError('has incomplete or invalid triangles')
  const inverse = normalMatrix(matrix)
  for (let offset = 0; offset < positions.length; offset += 3) {
    const point = transform(matrix, vector(positions, offset))
    positions[offset] = point.x
    positions[offset + 1] = point.y
    positions[offset + 2] = point.z
    if (normals.length) {
      const direction = normalize3D(transform(inverse, vector(normals, offset), 0))
      normals[offset] = direction.x
      normals[offset + 1] = direction.y
      normals[offset + 2] = direction.z
    }
  }
  return {
    positions,
    normals,
    coordinates,
    colours,
    indices,
    material: appearance,
    ...(Object.keys(morphs).length && { morphs }),
    attributes,
    ...(region !== undefined && { regions: new Uint8Array(accessor(region)) }),
    ...(primitive.extras !== undefined && { extras: primitive.extras }),
  }
}
/** Stores mesh geometry and its material data. */
export type Mesh = ReturnType<typeof triangle>
/** Holds a decoded model and its source glTF payload. */
export type Model = Container & { meshes: Mesh[] }
export function vertices3D({ positions, normals, coordinates, colours, indices, material }: Mesh) {
  const vertices = new Float32Array(indices.length * 11)
  let face = { x: 0, y: 0, z: 0 }
  for (const [corner, index] of indices.entries()) {
    const point = vector(positions, index * 3)
    if (!normals.length && corner % 3 === 0) {
      const edge = (step: number) => subtract3D(vector(positions, indices[corner + step]! * 3), point)
      face = normalize3D(cross(edge(1), edge(2)))
    }
    const normal = normals.length ? vector(normals, index * 3) : face
    const colour = index * ((colours.length * 3) / positions.length)
    const channel = (offset: number) => material.factor[offset]! * (colours[colour + offset] ?? 1)
    vertices.set(
      [
        point.x,
        point.y,
        point.z,
        normal.x,
        normal.y,
        normal.z,
        coordinates[index * 2] ?? 0,
        coordinates[index * 2 + 1] ?? 0,
        channel(0),
        channel(1),
        channel(2),
      ],
      corner * 11,
    )
  }
  rememberColours(vertices, colours, indices, positions.length / 3, material.factor)
  return vertices
}
export function readPrimitives3D<Part>(
  file: string,
  bytes: Uint8Array,
  mode: number,
  decode: (
    container: Container,
    primitive: Primitive,
    matrix: Matrix4,
    mesh: Container['source']['meshes'][number],
    skin?: number,
  ) => Part | undefined,
): Result<Container & { meshes: Part[] }> {
  try {
    const container = container3D(bytes)
    const { source } = container
    const meshes: Part[] = []
    const identity = compose(vector([0, 0, 0]))
    function append(slot: number, matrix: Matrix4, skin?: number) {
      const mesh = required(source.meshes[slot])
      for (const primitive of mesh.primitives) {
        if (primitive.mode === mode) {
          const part = decode(container, primitive, matrix, mesh, skin)
          if (part) meshes.push(part)
        } else if (primitive.mode !== 0 && primitive.mode !== 4) throw new ModelError('needs triangle primitives')
      }
    }
    const visited = new Set<number>()
    function visit(slot: number, parent: Matrix4) {
      if (visited.has(slot)) throw new ModelError('repeats a node')
      visited.add(slot)
      const node = required(source.nodes[slot])
      const rotation = node.rotation
      const local = node.matrix
        ? new Float32Array(node.matrix)
        : compose(
            vector(node.translation ?? [0, 0, 0]),
            rotation && { ...vector(rotation), w: rotation[3] },
            node.scale && vector(node.scale),
          )
      const world = multiply(parent, local)
      if (node.skin !== undefined) required(source.skins[node.skin])
      if (node.mesh !== undefined) append(node.mesh, node.skin === undefined ? world : identity, node.skin)
      for (const child of node.children) visit(child, world)
    }
    if (source.scenes.length || source.scene !== undefined) {
      for (const root of required(source.scenes[source.scene ?? 0]).nodes) visit(root, identity)
    } else if (source.nodes.length) {
      const children = new Set(source.nodes.flatMap((node) => node.children))
      for (const slot of source.nodes.keys()) if (!children.has(slot)) visit(slot, identity)
      if (visited.size !== source.nodes.length) throw new ModelError('has a loop in its nodes')
    } else for (const slot of source.meshes.keys()) append(slot, identity)
    // A separate motion model supplies keys for a figure whose skin lives in another GLB.
    if (mode === 4 && !source.meshes.length && source.animations.length) {
      const clips = readClips(container, file)
      if (!clips.ok) return clips
    } else if (!meshes.length) throw new ModelError(mode === 4 ? 'has no triangle mesh' : 'has no splats in it')
    return { ok: true, value: { ...container, meshes } }
  } catch (error) {
    const reason = error instanceof ModelError ? error.message : 'has invalid glTF data'
    return {
      ok: false,
      problems: [
        {
          file,
          line: 1,
          message: file + ' ' + reason + '.',
          fix:
            mode === 0
              ? 'Export a .glb with KHR_gaussian_splatting ellipses.'
              : 'Export a glTF 2.0 .glb with triangles, embedded images and no compression or extra extensions.',
        },
      ],
    }
  }
}
/**
 * Parses a GLB or reports model errors.
 * @param file - Source path for diagnostics.
 * @param bytes - GLB contents.
 */
export function readGlb(file: string, bytes: Uint8Array): Result<Model> {
  return readPrimitives3D(file, bytes, 4, triangle)
}
