import { BufferAttribute, InstancedBufferAttribute, type BufferGeometry } from 'three/webgpu'
import type { Geometry } from '../../geometry/batches.ts'
import { visibility } from './mask.ts'

export function coverage(source: Geometry) {
  if (!visibility.get(source) || !Object.hasOwn(source, 'live')) return
  if (source.program?.pass === 'splat') return 'clip'
  if (visibility.get(source)!.discard) return 'discard'
}

export function bindCoverage(geometry: BufferGeometry, source: Geometry) {
  const mask = visibility.get(source)
  if (!mask || !Object.hasOwn(source, 'live')) return
  const { bytes } = mask
  const mode = coverage(source)
  if (!mode) {
    const indices: number[] = []
    for (let i = 0; i < bytes.length; i += 3) if (bytes[i]) indices.push(i, i + 1, i + 2)
    geometry.setIndex(indices)
  } else if (mode === 'clip') {
    geometry.deleteAttribute('order')
    geometry.setAttribute('visiblePoint', new InstancedBufferAttribute(bytes, 1))
  } else geometry.setAttribute('visiblePoint', new BufferAttribute(bytes, 1))
}
