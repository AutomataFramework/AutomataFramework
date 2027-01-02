import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { writeContent } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { stockMaterial } from '../src/look/stock.ts'
import { material } from '../src/materials/material.ts'
import { materialLibrary } from '../src/material-draw/library.ts'
import { surfaceCache } from '../src/render-graph/surfaces/cache.ts'
import { mesh, splat } from '../src/shaders/forward/programs.ts'
import { plainLook } from '../src/look-definition/definition.ts'
import { passNotes3D } from '../src/look/notes.ts'
import { modern, vintage } from '../src/look.ts'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
for (const [name, lobe, slot] of [
  ['skin', 'subsurface', 4],
  ['eyes', 'transmission', 5],
] as const) {
  const file = stockMaterial(name)
  test(name + ' round trips as a stock material and matches the gallery', () => {
    const source = read('../presets/materials/' + name + '.json')
    expect(file.id).toBe(name)
    expect(file[lobe]).toBeGreaterThan(0)
    expect(file.maps).toEqual({})
    expect(file.linearColour).toBeDefined()
    expect(writeContent(material, material.schema.parse(JSON.parse(source)))).toBe(source)
    expect(read('../../examples-3d/modern/public/content/' + name + '.json')).toBe(source)
    for (const look of [vintage, plainLook().start]) {
      const { omitted } = passNotes3D(look, { ...look.passes.high, materialLobes: true })
      expect(omitted[lobe]).toEqual({ node: lobe, reason: 'Requires physical lighting.' })
    }
  })
  for (const pass of ['mesh', 'splat'] as const)
    test(name + ' binds only its own lobe on a ' + pass + ' figure', () => {
      const owner = {
        programs: {},
        gpu: { limits: { maxTextureSize: 4096 } },
        texture: () => ({ write() {}, destroy() {} }),
      } as unknown as RenderOwner
      materialLibrary.set(owner.programs, new Map([[name, { material: file }]]))
      const cache = surfaceCache(owner, true)
      const vertices = new Float32Array(pass === 'mesh' ? 33 : 16)
      const data = new Float32Array(256)
      const rows = new Float32Array(12)
      const batch = { material: name, joints: rows, uniforms: data, geometry: { vertices, program: { pass } } }
      const command = { shader: pass === 'mesh' ? mesh : splat, batch, vertices, data, rows }
      try {
        expect(cache.bind(command).features).not.toContain('MATERIAL_LOBES')
        const surface = cache.bind(command, false, true)
        expect(surface.features).toContain('MATERIAL_LOBES')
        const expected = Float32Array.of(0, 0, 0, 0, 0, 0, file.roughness, file.metallic)
        expected[slot] = file[lobe]!
        expect(surface.inputs.materialLobes).toEqual(expected)
      } finally {
        cache.destroy()
        materialLibrary.delete(owner.programs)
      }
    })
}

test('D14 keeps the Ultra evaluation reproducible and tracing out of the pass schema', () => {
  const report = read('../../../docs/superpowers/audits/m4b-7-tracing.md')
  for (const term of [
    'D14',
    'WebGPU',
    'WebGL2',
    'WGSL',
    'BVH',
    'ReSTIR DI',
    'ReSTIR GI',
    'M4B.2c',
    'M4B.2e',
    'Step 3b',
    'Mac M1 Phase 8 Gate',
  ])
    expect(report).toContain(term)
  expect(report).not.toMatch(/(?:file:\/\/|[a-z]:\\Users\\|TODO|TBD)/i)
  expect(Object.keys(modern.passes.ultra).filter((name) => /raytrac|pathtrac|computeTrac/i.test(name))).toEqual([])
})
