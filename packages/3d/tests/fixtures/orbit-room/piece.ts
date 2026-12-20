import { glb, splatFile } from '../../lib/glb.ts'

export function piece() {
  const points: number[] = []
  for (let row = -10; row <= 10; row++)
    for (let column = -10; column <= 10; column++) points.push(column * 0.11, row * 0.11, 0)
  return glb(splatFile(points))
}
