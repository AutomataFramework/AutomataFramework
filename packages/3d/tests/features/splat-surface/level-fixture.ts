import { splatLevels } from '../../../src/figure-draw/splats/levels.ts'
import { attributes3D } from '../../../src/surfaces/skin.ts'

export function line(count: number, opacity = 1) {
  const vertices = new Float32Array(16 * count)
  for (let i = 0; i < count; i++)
    vertices.set([i, 0, 0, 0, 0, 0.25, 1, 0, 0, 0, 1, 0, i % 2, 0, 1 - (i % 2), opacity], 16 * i)
  return { vertices }
}

/** Non-diagonal covariances, mixed skin influences, unequal areas and non-primary pigments. */
export function levelBytes() {
  const count = 257
  const { vertices } = line(count)
  const regions = new Uint8Array(count)
  const joints = new Uint16Array(count * 4)
  const weights = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    regions[i] = i % 3
    const size = 0.1 + (i % 5) / 8
    vertices.set(
      [
        i % 11,
        Math.floor(i / 11) % 9,
        (i % 7) / 3,
        0,
        0,
        0.08,
        0.6 * size,
        0.8 * size,
        0,
        -0.8,
        0.6,
        0,
        (i % 19) / 18,
        (i % 13) / 12,
        (i % 23) / 22,
        (i % 17) / 16,
      ],
      16 * i,
    )
    joints.set([i % 7, i % 4, 9, 10], 4 * i)
    weights.set([0.4, 0.3, 0.2, 0.1], 4 * i)
  }
  const skin = attributes3D({ joints, weights })
  return splatLevels({ vertices, skin, regions }).flatMap(({ levels }) =>
    levels
      .slice(1)
      .flatMap((level) =>
        [level.vertices, level.skin!, level.regions!].flatMap((array) =>
          Array.from(new Uint8Array(array.buffer, array.byteOffset, array.byteLength)),
        ),
      ),
  )
}
