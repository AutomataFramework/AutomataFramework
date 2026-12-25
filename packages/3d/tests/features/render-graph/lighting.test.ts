import { expect, test } from 'bun:test'
import { BufferGeometry, MeshBasicMaterial, type Scene } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { qualityPresets3D } from '../../../src/appearance/passes.ts'
import { lightingNodes } from '../../../src/render-graph/modern/lighting.ts'
import type { NodeContext3D, ScenePass3D } from '../../../src/render-graph/types.ts'
import { frame } from './frame.ts'

test('Modern retains unchanged draws but refreshes caster membership and feature choices', () => {
  let requests = 0
  const material = new MeshBasicMaterial()
  const owner = {
    gpu: { api: 'webgpu', limits: { maxTextureSize: 1024 } },
    targets: { add() {}, get: () => ({}) },
    programs: {
      program() {
        requests++
        return { material, inputs: [{ name: 'draw' }] }
      },
    },
  } as unknown as RenderOwner
  const surface = {
    geometry: new BufferGeometry(),
    id: 7,
    inputs: { draw: new Float32Array(128) },
    features: [] as string[],
  }
  const surfaces = [surface]
  let casts = true
  const nodes = lightingNodes(
    owner,
    { ...qualityPresets3D.low, extra: false },
    {
      dynamic: true,
      surfaces,
      casters: () => casts,
      lights: new Float32Array(128),
      film: new Float32Array(64),
      shadowViews: [new Float32Array(16)],
    },
    1,
  )
  const scenes = new Map<string, Scene>()
  const context = {
    scene(pass: ScenePass3D) {
      scenes.set(pass.name, pass.scene!)
      return {}
    },
  } as NodeContext3D
  for (const node of nodes) node.build(context)
  const shadow = scenes.get('shadow-cascade-1')!
  const forward = scenes.get('forward')!
  const initial = forward.children[0]
  const update = () => {
    for (const node of nodes) node.update?.(frame(32, 32))
  }
  expect(requests).toBe(2)
  surfaces[0] = { ...surface, id: 9, inputs: { draw: new Float32Array(128) } }
  update()
  expect(requests).toBe(2)
  expect(forward.children[0]).toBe(initial)
  casts = false
  update()
  expect(shadow.children).toHaveLength(0)
  expect(forward.children[0]).toBe(initial)
  surfaces[0] = { ...surface, features: ['UNLIT'] }
  update()
  expect(requests).toBe(3)
  casts = true
  update()
  expect(shadow.children).toHaveLength(1)
  expect(requests).toBe(4)
  for (const node of nodes) node.destroy?.()
  expect(forward.children).toHaveLength(0)
  expect(shadow.children).toHaveLength(0)
})
