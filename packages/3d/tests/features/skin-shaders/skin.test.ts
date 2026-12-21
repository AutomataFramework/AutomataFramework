import { test, expect } from 'bun:test'
import { boneRowsGLSL, boneRowsWGSL } from '../../../src/index.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { reference } from '../figures/game.ts'
import { reader } from '../figures/files.ts'
for (const surface of ['mesh', 'splat'])
  test('FIG-21 WebGL2 vertex uniforms for ' + surface, async () => {
    const backend = referenceBackend3D()
    const stages: string[] = []
    backend.createProgram = (program) => {
      if (program.skinned && program.pass === surface) {
        expect(program.wgsl).toContain(boneRowsWGSL(0, 3))
        stages.push(program.vertex)
      }
      return program
    }
    await reference(reader(surface), backend)
    expect(stages).toHaveLength(1)
    const vertex = stages[0]!
    expect(vertex).toContain(boneRowsGLSL)
    expect(vertex).not.toContain('jointRows')
    let vectors = 0
    for (const [declaration] of vertex.replace(boneRowsGLSL, '').matchAll(/uniform\s+[^;]+;/g)) {
      const match = /^uniform\s+(\w+)\s+\w+(?:\[(\d+)\])?;/.exec(declaration)!
      vectors += Number(match[2] ?? 1) * Number(/^mat(\d)/.exec(match[1]!)?.[1] ?? 1)
    }
    expect(vectors).toBeLessThanOrEqual(256)
  })
