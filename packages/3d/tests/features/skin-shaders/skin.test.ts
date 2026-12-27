import { test, expect } from 'bun:test'
import { plainMesh } from '../../../src/shaders/plain/mesh.ts'
import { plainSplat } from '../../../src/shaders/plain/splat.ts'
import { boneRows } from '../../../src/shaders/shared/skin.ts'
for (const source of [plainMesh, plainSplat])
  test('FIG-21 WebGL2 vertex uniforms for ' + source.name, () => {
    expect(source.inputs).toContain(boneRows)
    expect(source.features).toContain('SKINNED')
    expect(boneRows.length! * 16).toBe(6144)
    const vectors = source.inputs
      .filter((value) => value !== boneRows)
      .reduce((total, value) => total + (value.type === 'mat4' ? 4 : 1) * Number(value.length ?? 1), 0)
    expect(vectors).toBeLessThanOrEqual(256)
  })
