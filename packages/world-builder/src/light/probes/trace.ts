import { normalize3D, type Vector3D } from '@automataframework/core'
import { reflectionProbe, transform, type Material, type BuiltMesh } from '@automataframework/3d/scene'
import { projectScene } from '../../asset-scene/scene.ts'
import { probeTracer } from '../trace.ts'
import { filterFace } from './filter.ts'

export function sceneProbes(cwd: string, plan: string, source = projectScene(cwd, plan)) {
  const objects = source?.componentObjects('reflectionProbe3D').pieces ?? []
  return objects.map(({ world, components }) => {
    const settings = reflectionProbe.parse(components!.reflectionProbe3D)
    const { x, y, z } = transform(world, { x: 0, y: 0, z: 0 })
    if (Object.values(settings.size3D).some((size) => size <= 0)) throw Error('Expected a positive reflection box.')
    return Object.assign(settings, { position3D: { x, y, z } })
  })
}

export function faceColours(meshes: BuiltMesh[], materials: Readonly<Record<string, Material>> = {}) {
  const colours = new Map<number, readonly number[]>()
  let first = 0
  for (const mesh of meshes) {
    const material = mesh.material && materials[mesh.material]
    const end = first + mesh.positions.length / 9
    if (material) {
      const rgb =
        material.linearColour ?? [1, 3, 5].map((at) => Number.parseInt(material.colour.slice(at, at + 2), 16) / 255)
      for (let face = first; face < end; face++) colours.set(face, rgb)
    }
    first = end
  }
  return colours
}

export function traceCube(
  trace: ReturnType<typeof probeTracer>,
  colours: ReturnType<typeof faceColours>,
  point: Vector3D,
  size: number,
) {
  const faces = []
  for (let face = 0; face < 6; face++) {
    const pixels = new Float64Array(size * size * 3)
    const sign = face % 2 ? -1 : 1
    for (let index = 0; index < size * size; index++) {
      const u = (((index % size) + 0.5) * 2) / size - 1
      const v = ((Math.floor(index / size) + 0.5) * 2) / size - 1
      const ray = face < 2 ? { x: sign, y: v, z: u } : face < 4 ? { x: u, y: sign, z: v } : { x: u, y: v, z: sign }
      pixels.set(trace(point, face * size * size + index, undefined, { ray: normalize3D(ray), colours }), index * 3)
    }
    faces.push(filterFace(pixels, size))
  }
  return Buffer.concat(faces)
}
