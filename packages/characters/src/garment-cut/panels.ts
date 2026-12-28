import type { Panel3D } from '../recipe-outfit/outfit.ts'

export function garmentPanels3D(panels: Panel3D[]) {
  const coordinates: number[] = [],
    indices: number[] = []
  const edges = new Map<string, number[]>()
  const links: [number, number][] = []
  const pins: number[] = []
  for (const { id, on, nu, nv, around } of panels) {
    const start = coordinates.length / 2
    const row = (v: number) => Array.from({ length: nu }, (_, u) => start + nu * v + u)
    const column = (u: number) => Array.from({ length: nv }, (_, v) => start + nu * v + u)
    edges.set(id + '.u0', column(0))
    edges.set(id + '.u1', column(nu - 1))
    edges.set(id + '.v0', row(0))
    edges.set(id + '.v1', row(nv - 1))
    pins.push(...row(0))
    const ascending = ['torso', 'head', 'hat', 'band'].includes(on)
    const forward = around[1] > around[0] === ascending
    for (let v = 0; v < nv; v++)
      for (let u = 0; u < nu; u++) {
        const point = start + v * nu + u
        coordinates.push(u / (nu - 1), v / (nv - 1))
        if (u) links.push([point - 1, point])
        if (v) links.push([point - nu, point])
        if (!u || !v) continue
        const a = point - nu - 1,
          b = point - nu,
          c = point - 1
        if (forward) indices.push(a, b, point, a, point, c)
        else indices.push(a, point, b, a, c, point)
      }
  }
  return { coordinates, indices, edges, links, pins }
}
