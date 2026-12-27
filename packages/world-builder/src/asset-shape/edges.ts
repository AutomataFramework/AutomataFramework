export function plane(a: number[], b: number[], c: number[]) {
  const cross = (i: number, j: number) => (b[i]! - a[i]!) * (c[j]! - a[j]!) - (b[j]! - a[j]!) * (c[i]! - a[i]!)
  const normal = [cross(1, 2), cross(2, 0), cross(0, 1)]
  const length = Math.sqrt(normal.reduce((sum, value) => sum + value * value, 0)) || 1
  const coefficients = normal.map((value) => value / length)
  coefficients.push(-coefficients.reduce((sum, value, i) => sum + value * a[i]!, 0))
  return coefficients.flatMap((x) => coefficients.map((y) => x * y))
}
export function add(target: number[], source: number[]) {
  for (let i = 0; i < 16; i++) target[i] = target[i]! + source[i]!
}
export function cost(matrix: number[], point: number[]) {
  let sum = 0
  for (let i = 0; i < 16; i++) sum += matrix[i]! * (point[i >> 2] ?? 1) * (point[i % 4] ?? 1)
  return Math.max(0, sum)
}
type Edge = { from: number; to: number; error: number; length: number }
function compare(a: Edge, b: Edge) {
  return a.error - b.error || a.length - b.length || a.from - b.from || a.to - b.to
}
export function edges() {
  const heap: Edge[] = []
  return {
    push(edge: Edge) {
      let i = heap.length
      while (i) {
        const parent = (i - 1) >> 1
        if (compare(heap[parent]!, edge) <= 0) break
        heap[i] = heap[parent]!
        i = parent
      }
      heap[i] = edge
    },
    pop() {
      const first = heap[0],
        last = heap.pop()
      if (heap.length && last) {
        let i = 0
        while (2 * i + 1 < heap.length) {
          let child = 2 * i + 1
          if (heap[child + 1] && compare(heap[child + 1]!, heap[child]!) < 0) child++
          if (compare(last, heap[child]!) <= 0) break
          heap[i] = heap[child]!
          i = child
        }
        heap[i] = last
      }
      return first
    },
  }
}
