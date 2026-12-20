import { glb, splatFile } from '../../lib/glb.ts'
// A little robot on a plinth. Leave openings for the eyes and mouth.
export function statue() {
  const points: number[] = []
  for (let row = -13; row <= 13; row++)
    for (let column = -8; column <= 8; column++) {
      const side = Math.abs(column)
      const base = row <= -11
      const legs = row < -5 && side >= 2 && side <= 4
      const body = row >= -5 && row <= 4 && (side <= 4 || (side >= 6 && side <= 7 && row >= -3))
      const neck = row === 5 && side <= 2
      const head = row >= 6 && side <= 5 && !(row >= 9 && row <= 10 && side === 3) && !(row === 7 && side <= 2)
      if (base || legs || body || neck || head) points.push(column * 0.13, row * 0.13, 0)
    }
  const file = splatFile(points, false, true)
  // Exercise disc lighting on the plinth in both shaders.
  const scales = file.source.accessors[file.attributes['KHR_gaussian_splatting:SCALE']!]!
  const start = file.source.bufferViews[scales.bufferView]!.byteOffset
  for (let point = 0; point < 51; point++) file.binary.writeFloatLE(0, start + point * 12 + 8)
  file.source.materials = []
  for (const primitive of file.source.meshes[0]!.primitives) Reflect.deleteProperty(primitive, 'material')
  return glb(file)
}
