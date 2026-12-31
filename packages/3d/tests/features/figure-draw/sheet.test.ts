import { clothFrame } from '../../lib/cloth.ts'
import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { StorageBufferAttribute } from 'three/webgpu'
import { sheetRows } from '../../../src/draw/figure.ts'
import { surfaceCache } from '../../../src/render-graph/geometry/surfaces.ts'
import { modernMesh } from '../../../src/shaders/physical/figures/figure.ts'
import { modernSplat } from '../../../src/shaders/physical/figures/splat.ts'
import { vintageMesh } from '../../../src/shaders/retro/figures/figure.ts'
import { vintageSplat } from '../../../src/shaders/retro/figures/splat.ts'
import { sheetBase, withSheet } from '../../../src/shaders/shared/cloth.ts'
import { offlineShader } from '../../lib/offline-shader.ts'

for (const [physical, mesh, splat] of [
  [true, modernMesh, modernSplat],
  [false, vintageMesh, vintageSplat],
] as const)
  for (const pass of ['mesh', 'splat'] as const) {
    const shader = pass === 'mesh' ? mesh : splat
    test(shader.name + ' binds a sheet for colour and depth only while attached', () => {
      const owner = {
        gpu: { limits: { maxTextureSize: 4096 } },
        texture: () => ({ write() {}, destroy() {} }),
      } as unknown as RenderOwner
      const cache = surfaceCache(owner, physical)
      const vertices = new Float32Array(pass === 'mesh' ? 33 : 16)
      const rows = new Float32Array(12)
      const data = new Float32Array(256)
      const batch = { joints: rows, uniforms: data, geometry: { vertices, program: { pass } } }
      clothFrame(batch.geometry, new Float32Array(24))(rows, new Float32Array(4))
      const bind = () => cache.bind({ shader, batch, rows, vertices, data }).source
      expect(bind()).toBe(shader)
      const binding = { slot: 0, attribute: new StorageBufferAttribute(1, 4) }
      sheetRows.set(rows, binding)
      const bound = bind()
      expect(bound).toBe(withSheet(shader, binding))
      expect(sheetBase(bound)).toBe(shader)
      const passes = [[], ['DEPTH_ONLY']]
      if (shader.features.includes('LATE')) passes.push(['LATE'])
      for (const features of passes) {
        const program = offlineShader(bound, false, features, 4, pass === 'mesh' ? 'skinned' : 'skinnedSplat')
        expect(program.vertex).toContain('var<storage, read>')
      }
      sheetRows.delete(rows)
      expect(bind()).toBe(shader)
      cache.destroy()
    })
  }
