import { expect, test } from 'bun:test'
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, Scene } from 'three/webgpu'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import { batchPass } from '../../../src/figure-draw/render/pass.ts'
import { actors } from '../../../src/figure-draw/view-mask/actors.ts'
import { maskView, viewGeometry } from '../../../src/figure-draw/view-mask/index.ts'
import { blendPose, pose } from '../../../src/camera-rig/poses.ts'
import { attributes3D } from '../../../src/surfaces/skin.ts'
import { firstPersonHiddenRegions, type Batch, type DrawList } from '../../../src/index.ts'

const point = (z: number) => ({ x: 0, y: 0, z })
const lens = { type: 'perspective', fieldOfView: 68 } as const
const mask = {
  subject: 12,
  hair: true,
  headwear: true,
  regions: firstPersonHiddenRegions,
  within: 0.23,
  pivot3D: point(0),
}
const inside = { ...pose(point(0), point(-1), lens), mask }
const outside = pose(point(1), point(0), lens)

function part(region: number, subject = 12, joint = 1): Batch {
  const joints = new Float32Array(24)
  actors.set(joints, { subject, head: 1 })
  const skin = attributes3D({
    joints: Array.from({ length: 6 }, () => [joint, 0, 0, 0]).flat(),
    weights: Array.from({ length: 6 }, () => [1, 0, 0, 0]).flat(),
  })
  return {
    joints,
    uniforms: new Float32Array(40),
    geometry: { skin, vertices: new Float32Array(66), regions: new Uint8Array([region, region, region, 0, 2, 3]) },
  }
}

test('view passes hide the head, hair and head-bound garments at 23 cm while shadows keep every triangle', () => {
  const body = part(1)
  const other = part(1, 13)
  const hair = part(5)
  const hat = part(17)
  const coat = part(18, 12, 0)
  const splat = part(8)
  splat.geometry.program = { pass: 'splat' }
  const frame: DrawList = {
    projection: new Float32Array(16),
    faded: [],
    raw: [hair],
    solid: { background: [], program: { pass: 'mesh' }, draws: [body, other, hat, coat, splat] },
  }
  const mesh = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(18), 3))
  for (const fromHead of [true, false]) {
    for (const distance of [0.231, 0.23, 0.229, 0.5]) {
      const shot = fromHead
        ? blendPose(inside, outside, distance, false)
        : blendPose(outside, inside, 1 - distance, false)
      maskView(frame, shot)
      for (const batch of [body, hair, hat]) {
        if (distance <= 0.23) expect(Array.from(viewGeometry(batch, mesh)!.index!.array)).toEqual([3, 4, 5])
        else expect(viewGeometry(batch, mesh)).toBe(mesh)
        expect(viewGeometry(batch, mesh, true)).toBe(mesh)
      }
      expect(viewGeometry(other, mesh)).toBe(mesh)
      expect(viewGeometry(coat, mesh)).toBe(mesh)
      expect(viewGeometry(splat, mesh)).toBe(distance <= 0.23 ? undefined : mesh)
      expect(viewGeometry(splat, mesh, true)).toBe(mesh)
    }
  }
  mesh.dispose()
})

test('the figure pass submits a masked view and a complete shadow from the same skinned batch', () => {
  const material = new MeshBasicMaterial()
  const counts: number[] = []
  const owner = {
    gpu: { limits: { maxTextureSize: 64 } },
    programs: { program: () => ({ material, inputs: [] }) },
    texture: () => ({ write() {}, destroy() {} }),
    renderer: {
      render(scene: Scene) {
        const { geometry } = scene.children[0] as Mesh
        counts.push(geometry.index?.count ?? geometry.getAttribute('position').count)
      },
    },
  } as unknown as RenderOwner
  const pass = batchPass(owner)
  const colour = { description: { width: 8, height: 8 } } as GpuTexture
  const camera = new OrthographicCamera()
  const frame: DrawList = {
    projection: new Float32Array(16),
    faded: [],
    solid: { background: [], program: { pass: 'mesh' }, draws: [part(4)] },
  }
  pass.begin()
  maskView(frame, inside)
  pass.draw(colour, frame.solid, camera)
  pass.draw(colour, { ...frame.solid, shadow: true }, camera)
  maskView(frame, outside)
  pass.draw(colour, frame.solid, camera)
  pass.finish()
  pass.destroy()
  material.dispose()
  expect(counts).toEqual([3, 6, 6])
})
