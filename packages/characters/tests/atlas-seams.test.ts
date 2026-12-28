import { expect, test } from 'bun:test'
import { writePng } from '@automataframework/world-builder/pictures'
import { readGlb } from '../../3d/src/models/model.ts'
import { splats } from '../../3d/src/bake-write/splats.ts'
import { checked } from '../../3d/tests/lib/figure-fixture.ts'
import { bytes, options } from '../../3d/tests/features/bake/fixture.ts'
import { margin, packPatches3D } from '../src/texture-atlas/pack.ts'

test('red and blue pieces keep their own colour at every sampled seam', () => {
  const model = checked(readGlb('fabric', bytes))
  const mesh = model.meshes[0]!
  const width = 32,
    height = 16
  const pixels = new Uint8Array(width * height * 4)
  const patch = {
    width: 8 / 2600,
    height: 8 / 2600,
    detail: 1,
    nu: 2,
    nv: 2,
    paint: { weave: 'plain' as const, colour: () => '#ff0000' },
  }
  const pieces = packPatches3D([patch, patch], width, height)
  for (const [i, piece] of pieces.entries())
    for (let y = piece.y - margin; y < piece.y + piece.height + margin; y++)
      for (let x = piece.x - margin; x < piece.x + piece.width + margin; x++)
        pixels.set(i ? [0, 0, 255, 255] : [255, 0, 0, 255], 4 * (y * width + x))
  const texture = { ...mesh.material.texture!, bytes: writePng({ width, height, pixels }) }
  const meshes = pieces.map<typeof mesh>(({ x, y, width: w, height: h }, i) => ({
    attributes: mesh.attributes,
    positions: [0, 0, i, 1, 0, i, 0, 1, i],
    indices: [0, 1, 2],
    normals: [],
    colours: [],
    regions: new Uint8Array(3).fill(17 + i),
    material: { factor: [1, 1, 1, 1], texture },
    coordinates: [x / width, y / height, (x + w) / width, y / height, x / width, (y + h) / height],
  }))
  const data = splats(
    { ...model, meshes, source: { ...model.source, extras: { automataRegions: 1 } } },
    undefined,
    options,
  )
  expect(new Set(data.regions)).toEqual(new Set([17, 18]))
  for (const [index, region] of data.regions!.entries()) {
    const channels = data.colours.slice(index * 3, index * 3 + 3)
    expect(channels[0]!).toBeCloseTo((region === 17 ? 0.5 : -0.5) / 0.28209479177387814)
    expect(channels[2]!).toBeCloseTo(-channels[0]!)
    expect(data.atlasUV![index * 2]! < 0.5).toBe(region === 17)
  }
})
