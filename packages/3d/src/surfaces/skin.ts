export function attributes3D(
  { joints, weights }: { joints: ArrayLike<number>; weights: ArrayLike<number> },
  indices?: ArrayLike<number>,
) {
  const data = new Float32Array((indices?.length ?? joints.length / 4) * 8)
  const integers = new Uint32Array(data.buffer)
  for (let point = 0; point < data.length / 8; point++) {
    const source = (indices?.[point] ?? point) * 4
    for (let channel = 0; channel < 4; channel++) {
      integers[point * 8 + channel] = joints[source + channel]!
      data[point * 8 + 4 + channel] = weights[source + channel]!
    }
  }
  return data
}
