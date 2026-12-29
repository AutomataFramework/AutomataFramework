import type { FigureCloth, JointCollider } from '@automataframework/3d'
import { bounds, joinBytes, packGlb } from '@automataframework/3d/bake'
import type { BodyMesh } from '../garment-cut/garment-fit.ts'
import type { outfitLayers3D } from '../outfit/outfit.ts'

const component = { float: 5126, unsignedInt: 5125, unsignedByte: 5121 }
const matrix4Width = 16
const scalarWidth = 1
const hairLayer = 31
const hairRegion = 5
const garmentRegionBase = 16

export function figureFile(
  body: BodyMesh,
  { parts, particles, mask, covered }: ReturnType<typeof outfitLayers3D>,
  atlas?: {
    regions: Uint8Array
    png: Uint8Array
    cards: { wisp: Uint8Array; lash: Uint8Array }
    record: object
    colliders: JointCollider[]
    hairColliders: NonNullable<FigureCloth['hairColliders']>
  },
) {
  const pieces: Uint8Array[] = []
  const bufferViews: { buffer: number; byteOffset: number; byteLength: number; byteStride?: number }[] = []
  const accessors: object[] = []
  let byteLength = 0
  function view(array: Uint8Array | Float32Array | Uint32Array, padded = false) {
    const data = padded
      ? new Uint8Array(array.length * 4)
      : new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
    if (padded) array.forEach((value, index) => (data[index * 4] = value))
    pieces.push(data)
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: data.length, ...(padded && { byteStride: 4 }) })
    byteLength += data.length
    return bufferViews.length - 1
  }
  function add(array: Uint8Array | Float32Array | Uint32Array, width: number) {
    const componentType =
      array instanceof Float32Array
        ? component.float
        : array instanceof Uint32Array
          ? component.unsignedInt
          : component.unsignedByte
    const type = width === matrix4Width ? 'MAT4' : width === scalarWidth ? 'SCALAR' : 'VEC' + width
    const limits = width === 3 && array instanceof Float32Array ? bounds(array) : {}
    return (
      accessors.push({
        bufferView: view(array, width === scalarWidth && componentType === component.unsignedByte),
        componentType,
        count: array.length / width,
        type,
        ...limits,
      }) - 1
    )
  }
  // Skin and hair share geometry across primitives. Only the cards switch UVs.
  const coordinates = new Map<number[], number>()
  function texcoords(uv: number[]) {
    const known = coordinates.get(uv)
    if (known !== undefined) return known
    const index = add(new Float32Array(uv), 2)
    coordinates.set(uv, index)
    return index
  }
  const written = new Map<Float32Array, Record<string, number>>()
  function attributes({ mesh, binding, extras }: (typeof parts)[number]) {
    const known = written.get(mesh.positions)
    if (known) return known
    const tag = extras.automataLayer === hairLayer ? hairRegion : garmentRegionBase + extras.automataLayer
    const result = {
      _REGION: add(
        mesh.positions === body.positions
          ? (atlas?.regions ?? new Uint8Array(mesh.positions.length / 3))
          : new Uint8Array(mesh.positions.length / 3).fill(tag),
        scalarWidth,
      ),
      POSITION: add(mesh.positions, 3),
      NORMAL: add(mesh.normals, 3),
      JOINTS_0: add(new Uint8Array(mesh.joints), 4),
      WEIGHTS_0: add(new Float32Array(mesh.weights), 4),
      _CLOTH_PARTICLES: add(binding['_CLOTH_PARTICLES'], 4),
      _CLOTH_WEIGHTS: add(binding['_CLOTH_WEIGHTS'], 4),
    }
    written.set(mesh.positions, result)
    return result
  }
  const primitives = parts.map((part) => ({
    attributes: { ...attributes(part), ...(atlas && { TEXCOORD_0: texcoords(part.uv) }) },
    indices: add(new Uint32Array(part.mesh.indices), scalarWidth),
    material: atlas ? part.material : undefined,
    extras: 'afterFinish' in part && part.afterFinish ? { ...part.extras, automataAfterFinish: true } : part.extras,
  }))
  const { joints } = body.rig
  const children = (parent: number) => joints.flatMap((joint, i) => (joint.parent === parent ? [i + 1] : []))
  const nodes = joints.map(({ name, position3D, rotation3D, scale3D }, i) => ({
    name,
    translation: Object.values(position3D),
    rotation: [rotation3D.x, rotation3D.y, rotation3D.z, rotation3D.w],
    scale: Object.values(scale3D),
    children: children(i).length ? children(i) : undefined,
  }))
  const inverseBindMatrices = add(new Float32Array(joints.flatMap((joint) => [...joint.inverseBind])), matrix4Width)
  const images =
    atlas &&
    [atlas.png, atlas.cards.wisp, atlas.cards.lash].map((png) => ({
      bufferView: view(png),
      mimeType: 'image/png',
    }))
  pieces.push(new Uint8Array((4 - (byteLength % 4)) % 4))
  const binary = joinBytes(pieces)
  return packGlb(
    {
      extras: {
        automataRegions: 1,
        automataCovered: covered,
        automataLayerMask: mask,
        automataCloth: particles,
        automataClothColliders: atlas?.colliders,
        automataHairColliders: atlas?.hairColliders,
      },
      asset: { version: '2.0', extras: { automataAuthor: atlas?.record } },
      buffers: [{ byteLength }],
      bufferViews,
      accessors,
      meshes: [{ primitives }],
      nodes: [{ mesh: 0, skin: 0 }, ...nodes],
      skins: [{ joints: joints.map((_, i) => i + 1), inverseBindMatrices }],
      scenes: [{ nodes: [0, ...children(-1)] }],
      scene: 0,
      ...(images && {
        materials: images.map((_, index) => ({
          doubleSided: true,
          pbrMetallicRoughness: { baseColorTexture: { index }, metallicFactor: 0 },
        })),
        textures: [{ source: 0 }, { source: 1, sampler: 0 }, { source: 2, sampler: 0 }],
        samplers: [{ wrapS: 33071, wrapT: 33071 }],
        images,
      }),
    },
    binary,
  )
}
