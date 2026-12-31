import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import example from '../../../../../docs/examples/sectors3D.json' with { type: 'json' }
import { buildEnvironment, coarseBakeProfile } from '../../../src/environment/build.ts'

export function project() {
  const cwd = mkdtempSync(join(tmpdir(), 'panel-'))
  const root = join(cwd, 'public')
  const folder = join(root, 'built', example.id)
  mkdirSync(root)
  const content = [
    { id: example.id, kind: 'sectors3D', path: 'yard.json' },
    { id: 'room', kind: 'scene3D', path: 'room.json' },
  ]
  writeFileSync(join(root, 'automata.json'), JSON.stringify({ content }))
  writeFileSync(join(root, 'yard.json'), JSON.stringify(example))
  return {
    cwd,
    content,
    root,
    build(cells?: number) {
      const components = cells
        ? { fracture3D: { cells, seed: 17, inside: 'chalk' }, material3D: { material: 'brick' } }
        : {}
      const scene = {
        kind: 'scene3D',
        format: 2,
        id: 'room',
        objects: [{ id: 'panel', components, position3D: { x: 2, y: 1, z: 10 }, scale3D: { x: 3, y: 2, z: 0.125 } }],
      }
      writeFileSync(join(root, 'room.json'), JSON.stringify(scene))
      const result = buildEnvironment(cwd, example.id, coarseBakeProfile)
      if (!result.ok) throw Error(JSON.stringify(result.problems))
      return Object.fromEntries(readdirSync(folder).map((name) => [name, readFileSync(join(folder, name))]))
    },
    [Symbol.dispose]() {
      rmSync(cwd, { recursive: true, force: true })
    },
  }
}
export function record() {
  using game = project()
  return game.build(64)['shards.panel.bin']!
}
