// Integrate Smith visibility and the Schlick tail against GGX half vectors.
// Each pair gives the directional energy of a unit reflector and of F0 = 0.
const cache = new Map<number, Float32Array>()
export function directionalEnergy3D(roughness: number) {
  const cached = cache.get(roughness)
  if (cached) return cached
  const samples = 2048,
    a = Math.max(0.0001, roughness ** 4),
    table = new Float32Array(40)
  for (let row = 0; row < 20; row++) {
    const view = Math.max(0.015, row / 19),
      side = Math.sqrt(1 - view * view)
    let total = 0,
      tail = 0
    for (let i = 0; i < samples; i++) {
      const u = (i + 0.5) / samples,
        h = Math.sqrt((1 - u) / (1 + (a - 1) * u))
      const vh = view * h + side * Math.sqrt(1 - h * h) * Math.cos(i * 2.399963229728653)
      const light = 2 * vh * h - view
      if (light <= 0) continue
      const weight =
        (2 * light * vh) /
        (h * (light * Math.sqrt(view * view * (1 - a) + a) + view * Math.sqrt(light * light * (1 - a) + a)))
      total += weight
      tail += weight * (1 - vh) ** 5
    }
    table[row * 2] = Math.min(1, total / samples)
    table[row * 2 + 1] = tail / samples
  }
  cache.set(roughness, table)
  return table
}
