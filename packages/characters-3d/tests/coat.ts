import assert from 'node:assert/strict'
import { normalize3D } from '@automataframework/core'
import { garmentIndex, outfitSlot } from '../../3d/src/features/bake-visibility/visibility.ts'
import type { Model3D } from '../../3d/src/features/gltf-meshes/model.ts'
import { readPng } from '../../3d/src/features/png/read.ts'
import { clothTexel } from '../../3d/src/features/png/texels.ts'
import { beside, strike } from './layers.ts'

const point = (values: number[], i: number) => ({ x: values[3 * i]!, y: values[3 * i + 1]!, z: values[3 * i + 2]! })

export function frontShirt(model: Model3D) {
  const shirt = model.meshes.find((mesh) => outfitSlot(mesh) === 'shirt')!
  const faces = Array.from({ length: shirt.indices.length / 3 }, (_, i) =>
    shirt.indices.slice(i * 3, i * 3 + 3).map((vertex) => point(shirt.positions, vertex)),
  )
  return (centre: ReturnType<typeof point>, normal: ReturnType<typeof point>) =>
    centre.z > 0 && faces.some((face) => strike(centre, normal, face) < 0.018)
}

// Check the extra enclosure test against the outer surfaces, independently of its grid.
export function checkEnclosure(model: Model3D) {
  const layers = model.meshes
    .filter((mesh) => mesh.regions![0]! >= 16)
    .map((mesh) => ({
      region: mesh.regions![0]!,
      triangles: Array.from({ length: mesh.indices.length / 3 }, (_, i) =>
        mesh.indices.slice(i * 3, i * 3 + 3).map((k) => point(mesh.positions, k)),
      ),
    }))
  const hidden = garmentIndex(model)
  let removed = 0,
    kept = 0
  for (const mesh of model.meshes) {
    const slot = outfitSlot(mesh)
    if (slot !== 'body' && mesh.regions![0]! < 16) continue
    const contact = slot === 'shirt' || slot === 'legs' || slot === 'body'
    for (const i of new Set(mesh.indices)) {
      const origin = point(mesh.positions, i)
      const normal = normalize3D(point(mesh.normals, i))
      const region = mesh.regions![i]!
      if (slot === 'coat' || slot === 'strap' || slot === 'waist') {
        assert.equal(hidden(origin, normal, region, true, 'enclosure'), false)
        continue
      }
      if (contact && hidden(origin, normal, region, true)) continue
      if (!hidden(origin, normal, region, true, 'enclosure')) {
        kept++
        continue
      }
      removed++
      const near = layers.flatMap((layer) =>
        layer.region > region ? layer.triangles.filter((face) => beside(origin, face, 0.07)) : [],
      )
      for (const axis of ['x', 'y', 'z'] as const)
        for (const delta of [-0.005, 0, 0.005]) {
          const start = { ...origin, [axis]: origin[axis] + delta }
          assert.ok(
            near.some((face) => strike(start, normal, face) < 0.065),
            slot + ' exposed vertex ' + i,
          )
        }
    }
  }
  assert.ok(kept > 100)
  return removed
}

// Track the filter footprint at the actual UV vertices, including the first garment column.
export function checkGutters(model: Model3D) {
  const { width, height, rgb } = readPng(model.meshes[0]!.material.texture!.bytes)
  let x = 0,
    y = 0,
    edge = false
  const image = {
    width,
    height,
    rgb: new Proxy(rgb, {
      get(target, key) {
        const sample = Math.floor(Number(key) / 3)
        assert.ok(Math.abs((sample % width) - x) <= 2 && Math.abs(Math.floor(sample / width) - y) <= 2)
        return target[Number(key)]
      },
    }),
  }
  const seen = new Set<number>()
  for (const mesh of model.meshes) {
    if (mesh.regions![0]! < 16) continue
    for (const i of mesh.indices) {
      x = Math.floor(mesh.coordinates[2 * i]! * width)
      y = Math.floor(mesh.coordinates[2 * i + 1]! * height)
      const offset = 3 * (y * width + x)
      if (seen.has(offset)) continue
      seen.add(offset)
      if (x === 1028) edge = true
      assert.ok(Number.isFinite(clothTexel(image, offset, 0)))
    }
  }
  assert.ok(edge && seen.size > 1000)
}
