import type { surface } from '../garment-fit/garment-fit.ts'

type Surface = Pick<ReturnType<typeof surface>, 'positions' | 'pins'> & { rigid?: number[] }
export function bindCloth3D(garment: Surface, hair: Surface) {
  const particles: { vertex: number; mesh: 'garment' | 'hair'; pinned: boolean; neighbors: number[] }[] = []
  function bind(mesh: 'garment' | 'hair', { positions, pins, rigid = [] }: Surface, limit: number) {
    const start = particles.length
    const distance = (a: number, b: number) =>
      (positions[a * 3]! - positions[b * 3]!) ** 2 +
      (positions[a * 3 + 1]! - positions[b * 3 + 1]!) ** 2 +
      (positions[a * 3 + 2]! - positions[b * 3 + 2]!) ** 2
    const nearest = new Float64Array(positions.length / 3).fill(Infinity)
    const pinned = new Set(pins)
    function add(vertex: number) {
      particles.push({ mesh, vertex, pinned: pinned.has(vertex), neighbors: [] })
      for (let i = 0; i < nearest.length; i++) nearest[i] = Math.min(nearest[i]!, distance(vertex, i))
    }
    const stride = Math.max(1, Math.ceil(pins.length / (limit / 2)))
    for (let i = 0; i < pins.length; i += stride) add(pins[i]!)
    while (particles.length - start < limit) {
      let next = 0
      for (let i = 1; i < nearest.length; i++) if (nearest[i]! > nearest[next]!) next = i
      if (!nearest[next]) break
      add(next)
    }
    const particleIndices = new Uint8Array(nearest.length * 4)
    const particleWeights = new Float32Array(nearest.length * 4)
    const candidates = particles.slice(start).map(({ vertex }, i) => ({ vertex, index: start + i }))
    for (let i = 0; i < nearest.length; i++) {
      const closest = candidates
        .map(({ vertex, index }) => ({ index, distance: distance(vertex, i) }))
        .toSorted((a, b) => a.distance - b.distance)
        .slice(0, 2)
      const factors = closest.map((item) => 1 / (item.distance + 1e-10))
      const sum = factors.reduce((a, b) => a + b, 0)
      for (let j = 0; j < 4; j++) {
        particleIndices[i * 4 + j] = closest[j % closest.length]!.index
        particleWeights[i * 4 + j] = (factors[j] ?? 0) / sum
      }
    }
    for (const { vertex, index } of candidates) {
      const neighbors = particles[index]!.neighbors
      for (const other of particleIndices.subarray(vertex * 4, vertex * 4 + 2))
        if (other !== index) neighbors.push(other)
    }
    // Stiff parts hang on one pinned node, which never moves.
    const still = candidates.find(({ vertex }) => pinned.has(vertex))
    if (still)
      for (const vertex of rigid) {
        particleIndices.fill(still.index, vertex * 4, vertex * 4 + 4)
        particleWeights.set([1, 0, 0, 0], vertex * 4)
      }
    return { _CLOTH_PARTICLES: particleIndices, _CLOTH_WEIGHTS: particleWeights }
  }
  return { particles, garment: bind('garment', garment, 80), hair: bind('hair', hair, 48) }
}
