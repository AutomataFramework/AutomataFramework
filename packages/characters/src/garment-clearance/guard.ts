import { subtract3D, normalize3D, cross, dot, type Vector3D } from '@automataframework/core'

export function guard(indices: number[], count: number, read: (index: number) => Vector3D, reference = read) {
  const faces = Array.from({ length: count }, () => [] as number[])
  for (let i = 0; i < indices.length; i++) {
    const start = i - (i % 3)
    faces[indices[i]!]!.push(indices[start + ((i + 1) % 3)]!, indices[start + ((i + 2) % 3)]!)
  }
  return (vertex: number, candidate: Vector3D) => {
    const pairs = faces[vertex]!,
      original = reference(vertex)
    for (let k = 0; k < pairs.length; k += 2) {
      const b = read(pairs[k]!),
        c = read(pairs[k + 1]!),
        edge = subtract3D(c, b)
      const normal = (a: Vector3D) => normalize3D(cross(edge, subtract3D(a, b)))
      const before =
        reference === read
          ? normal(original)
          : normalize3D(
              cross(
                subtract3D(reference(pairs[k + 1]!), reference(pairs[k]!)),
                subtract3D(original, reference(pairs[k]!)),
              ),
            )
      if (dot(before, before) > 0 && dot(before, normal(candidate)) <= 0.1) return false
    }
    return true
  }
}
