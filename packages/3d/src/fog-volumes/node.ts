import { uniform, uniformArray } from 'three/tsl'
import { Vector4 } from 'three/webgpu'
import type { RenderNode } from '../render-graph/types.ts'
import type { Records } from '../shaders/shared/records.ts'
import { packVolumes } from './pack.ts'

export function localFog(froxel: boolean) {
  const values = Array.from({ length: froxel ? 80 : 20 }, () => new Vector4())
  const rows = uniformArray<'vec4'>(values, 'vec4')
  const count = uniform(0, 'int')
  const read: Records = (index) => rows.element(index)
  let changed = false
  let previous = new Float32Array()
  function node(limit: number): RenderNode {
    let dropped: string[] = []
    return {
      name: 'fog-volumes',
      before: [froxel ? 'atmosphere' : 'forward'],
      reads: [],
      writes: [],
      build: () => ({}),
      droppedVolumes: () => dropped,
      update({ draws, camera }) {
        const packed = packVolumes(draws.scene, camera.position3D, limit, froxel)
        dropped = packed.dropped
        count.value = packed.count
        changed = previous.length !== packed.rows.length || packed.rows.some((v, i) => v !== previous[i])
        previous = packed.rows
        for (let i = 0; i < packed.count * 5; i++) values[i]!.fromArray(previous, i * 4)
      },
    }
  }
  return { node, count, read, changed: () => changed }
}
export type LocalFog = ReturnType<typeof localFog>
