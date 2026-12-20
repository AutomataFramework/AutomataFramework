type Vertex = number[]
function quad(output: number[], first: Vertex, second: Vertex, third: Vertex, fourth: Vertex) {
  output.push(...first, ...second, ...third, ...first, ...third, ...fourth)
}
function face(output: number[], axis: number, sign: number, offset: number) {
  function corner(horizontal: number, vertical: number) {
    const vertex = [0, 0, 0, 0, 0, 0]
    vertex[axis] = offset
    vertex[(axis + 1) % 3] = horizontal
    vertex[(axis + 2) % 3] = vertical
    vertex[axis + 3] = sign
    return vertex
  }
  const half = 0.5 * sign
  quad(output, corner(-half, -0.5), corner(half, -0.5), corner(half, 0.5), corner(-half, 0.5))
}
function box() {
  const output: number[] = []
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) face(output, axis, sign, sign / 2)
  return new Float32Array(output)
}
function plane() {
  const output: number[] = []
  face(output, 1, 1, 0)
  return new Float32Array(output)
}
function capsule() {
  const output: number[] = []
  const sides = 32
  const rings = 8
  function vertex(side: number, ring: number) {
    const angle = (side * 2 * Math.PI) / sides
    const upper = ring > rings
    const latitude = ((ring - rings - (upper ? 1 : 0)) * Math.PI) / (2 * rings)
    const x = Math.cos(angle) * Math.cos(latitude)
    const y = Math.sin(latitude)
    const z = Math.sin(angle) * Math.cos(latitude)
    return [x / 2, y / 2 + (upper ? 0.5 : -0.5), z / 2, x, y, z]
  }
  for (let ring = 0; ring <= 2 * rings; ring++) {
    for (let side = 0; side < sides; side++) {
      quad(output, vertex(side, ring), vertex(side, ring + 1), vertex(side + 1, ring + 1), vertex(side + 1, ring))
    }
  }
  return new Float32Array(output)
}
export const shapes3D = { plane, box, capsule }
