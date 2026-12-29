import type { Garment3D } from '../recipe-outfit/outfit.ts'

type Layer = {
  positions: Float32Array
  pins: number[]
  free: number[]
  patches: { name?: string; nu: number; nv: number }[]
}

export function garmentMotion(layers: Layer[], outfit: Garment3D[]) {
  const skirts = new Set<number>()
  const free: number[] = [],
    pins: number[] = [],
    rigid: number[] = []
  let start = 0
  for (const [index, layer] of layers.entries()) {
    const count = layer.positions.length / 3
    const item = outfit[index]!
    for (const vertex of layer.free) free.push(start + vertex)
    for (const pin of layer.pins) pins.push(start + pin)
    let patch = start
    for (const { name, nu, nv } of layer.patches) {
      if (name === 'collar') for (let i = 0; i < nu * nv; i++) rigid.push(patch + i)
      patch += nu * nv
    }
    if (item.panels.every(({ on }) => on === 'skirt')) for (let i = 0; i < count; i++) skirts.add(start + i)
    if (item.weave === 'leather' || item.panels.every(({ on }) => on === 'hat' || on === 'head'))
      for (let i = 0; i < count; i++) rigid.push(start + i)
    start += count
  }
  return { free, pins, rigid, skirts }
}
