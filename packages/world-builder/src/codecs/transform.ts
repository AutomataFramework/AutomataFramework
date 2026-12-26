// Each row is one output position, with sqrt(2) cos((2x + 1)uπ/16) in Q14 for nonzero frequencies.
const basis = [
  [16384, 22725, 21407, 19266, 16384, 12873, 8867, 4520],
  [16384, 19266, 8867, -4520, -16384, -22725, -21407, -12873],
  [16384, 12873, -8867, -22725, -16384, 4520, 21407, 19266],
  [16384, 4520, -21407, -12873, 16384, 19266, -8867, -22725],
  [16384, -4520, -21407, 12873, 16384, -19266, -8867, 22725],
  [16384, -12873, -8867, 22725, -16384, -4520, 21407, -19266],
  [16384, -19266, 8867, 4520, -16384, 22725, -21407, 12873],
  [16384, -22725, 21407, -19266, 16384, -12873, 8867, -4520],
]

function pass(source: Float64Array, target: Float64Array) {
  for (let row = 0; row < 64; row += 8) {
    for (let position = 0; position < 8; position++) {
      const weights = basis[position]!
      let sum = 0
      for (let frequency = 0; frequency < 8; frequency++) sum += source[row + frequency]! * weights[frequency]!
      target[position * 8 + row / 8] = sum
    }
  }
}

// Transpose on each pass. Keep integer products exact until the single final rounding.
export function inverse(
  block: Float64Array,
  scratch: Float64Array,
  plane: Uint8ClampedArray,
  offset: number,
  stride: number,
) {
  pass(block, scratch)
  pass(scratch, block)
  for (let row = 0; row < 8; row++)
    for (let column = 0; column < 8; column++)
      plane[offset + row * stride + column] = 128 + Math.round(block[row * 8 + column]! / 2 ** 31)
}
