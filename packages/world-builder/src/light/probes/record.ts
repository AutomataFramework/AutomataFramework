import type { BuiltMesh, Material } from '@automataframework/3d/scene'
import { probeTracer } from '../trace.ts'
import { faceColours, traceCube, type sceneProbes } from './trace.ts'

export type ProbeInput = {
  reflectionProbes?: ReturnType<typeof sceneProbes>
  materials?: Readonly<Record<string, Material>>
}

export function reflectionRecord(
  input: ProbeInput,
  meshes: BuiltMesh[],
  cast: Parameters<typeof probeTracer>[0],
  config: Parameters<typeof probeTracer>[1],
) {
  const probes = input.reflectionProbes
  if (!probes?.length) return Buffer.alloc(0)
  const header = Buffer.alloc(8)
  header.write('CUBE')
  header.writeUInt32LE(probes.length, 4)
  const chunks = [header]
  const trace = probeTracer(cast, config, config.sunKeys.find((key) => key.name === 'day') ?? config.sunKeys[0]!)
  const colours = faceColours(meshes, input.materials)
  for (const { position3D, size3D, faces, priority, parallax } of probes.toSorted(
    (left, right) => left.priority - right.priority,
  )) {
    const box = Buffer.alloc(28)
    for (const [index, axis] of (['x', 'y', 'z'] as const).entries()) {
      box.writeFloatLE(position3D[axis], index * 4)
      box.writeFloatLE(size3D[axis] / 2, 12 + index * 4)
    }
    box[24] = faces
    box[25] = priority
    box[26] = Number(parallax === 'box')
    chunks.push(box, traceCube(trace, colours, position3D, faces))
  }
  return Buffer.concat(chunks)
}
