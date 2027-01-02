const invalid = () => Error('Invalid reflection probe record.')

// One header row, then two box rows per probe in ascending priority and the six mip chains.
export function readCubes(view: DataView, offset: number, count: number) {
  if (!count || count > (view.byteLength - offset) / 28) throw invalid()
  const boxes = []
  let length = 1 + 2 * count
  let priority = 0
  for (let index = 0; index < count; index++) {
    if (offset + 28 > view.byteLength) throw invalid()
    const size = view.getUint8(offset + 24)
    const order = view.getUint8(offset + 25)
    const box = view.getUint8(offset + 26)
    if (![32, 64, 128].includes(size) || order < priority || box > 1 || view.getUint8(offset + 27)) throw invalid()
    priority = order
    const coordinates = Array.from({ length: 6 }, (_, axis) => view.getFloat32(offset + axis * 4, true))
    if (!coordinates.every(Number.isFinite) || coordinates.slice(3).some((value) => value <= 0)) throw invalid()
    offset += 28
    const texels = 2 * (4 * size * size - 1)
    boxes.push({ coordinates, size, box, offset, texels })
    offset += texels * 3
    if (offset > view.byteLength) throw invalid()
    length += texels
  }
  const rows = new Float32Array(length * 4)
  rows[0] = count
  let start = 1 + 2 * count
  for (const [index, item] of boxes.entries()) {
    const { coordinates, size, box, texels } = item
    rows.set([...coordinates.slice(0, 3), start, ...coordinates.slice(3), box ? size : -size], 4 + index * 8)
    for (let pixel = 0; pixel < texels; pixel++)
      for (let channel = 0; channel < 3; channel++) {
        const value = view.getUint8(item.offset + pixel * 3 + channel) / 255
        rows[(start + pixel) * 4 + channel] = 8 * value * value
      }
    start += texels
  }
  return { rows, offset }
}
