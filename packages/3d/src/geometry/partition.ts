export function partition(
  order: Int32Array,
  begin: number,
  end: number,
  axis: number,
  at: (index: number, axis: number) => number,
) {
  const middle = (begin + end) >>> 1
  // Partition around the median without sorting or copying each subtree.
  let left = begin,
    right = end - 1
  while (left < right) {
    const pivot = at(order[(left + right) >>> 1]!, axis)
    let low = left,
      high = right
    while (low <= high) {
      while (at(order[low]!, axis) < pivot) low++
      while (at(order[high]!, axis) > pivot) high--
      if (low <= high) {
        const value = order[low]!
        order[low++] = order[high]!
        order[high--] = value
      }
    }
    if (middle <= high) right = high
    else if (middle >= low) left = low
    else break
  }
}
