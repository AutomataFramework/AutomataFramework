import { test, expect } from 'bun:test'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { reference } from '../figures/game.ts'
import { reader } from '../figures/files.ts'
for (const surface of ['mesh', 'splat'])
  test('FIG-21 WebGL2 vertex uniforms for ' + surface, async () => {
    const backend = referenceBackend3D()
    const stages: string[] = []
    backend.createProgram = (program) => {
      if (program.skinned && program.pass === surface) stages.push(program.vertex)
      return program
    }
    await reference(reader(surface), backend)
    expect(stages).toHaveLength(1)
    const vertex = stages[0]!
    expect(vertex).toContain('uniform vec4 jointRows[192];')
    let vectors = 0
    for (const [declaration] of vertex.matchAll(/uniform\s+[^;]+;/g)) {
      const match = /^uniform\s+(\w+)\s+\w+(?:\[(\d+)\])?;/.exec(declaration)!
      vectors += Number(match[2] ?? 1) * Number(/^mat(\d)/.exec(match[1]!)?.[1] ?? 1)
    }
    expect(vectors).toBeLessThanOrEqual(256)
  })
