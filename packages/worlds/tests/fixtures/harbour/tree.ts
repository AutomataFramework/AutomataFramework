import { glb, splatFile } from '../../../../3d/tests/lib/glb.ts'
export function tree() {
  const points: number[] = []
  for (let row = 0; row <= 26; row++) {
    const width = row < 9 ? 1 : Math.floor(10 - (row - 9) / 2)
    for (let column = -width; column <= width; column++) points.push(column * 0.12, row * 0.12, 0)
  }
  return glb(splatFile(points))
}
