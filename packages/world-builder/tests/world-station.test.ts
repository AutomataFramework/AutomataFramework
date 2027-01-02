import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildEnvironment, coarseBakeProfile } from '../src/environment/build.ts'
import { prepareStudio } from '../../../scripts/environment-examples.ts'
import { project } from './bake-example.ts'

test('Station 8 supplies the exact gate shards from its own scene without changing the default hall bake', () => {
  const directory = mkdtempSync(join(tmpdir(), 'station-'))
  try {
    const cwd = project(directory, 'modern')
    const file = (path: string) => join(cwd, 'public', path)
    prepareStudio(cwd, 'modern')
    const shards = readFileSync(file('built/world-station/shards.gate.bin'))
    const manifest = JSON.parse(readFileSync(file('automata.json'), 'utf8'))
    // The baker resolves a single scene against a single plan. Select the station in this copy only.
    manifest.content = manifest.content.filter(
      ({ kind, id }: { kind: string; id: string }) => kind !== 'scene3D' || id === 'world-station',
    )
    writeFileSync(file('automata.json'), JSON.stringify(manifest))
    const result = buildEnvironment(cwd, 'hall', coarseBakeProfile)
    expect(result.ok).toBe(true)
    expect(readFileSync(file('built/hall/shards.gate.bin'))).toEqual(shards)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)
