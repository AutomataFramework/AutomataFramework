import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changes } from '../../scripts/shaders/rekey-check.ts'

test('shader rekeys preserve ordered tuples and multiplicity separately on each backend', () => {
  const directory = mkdtempSync(join(tmpdir(), 'rekey-'))
  const before = join(directory, 'before.snap')
  const after = join(directory, 'shaders-next.snap')
  const vertex = 'a'.repeat(64)
  const fragment = 'b'.repeat(64)
  const first = 'webgpu | mesh | ' + vertex + ' ' + fragment
  const second = 'webgl2 | draw | ' + fragment
  const renamed = first.replace('mesh', 'renamed')
  try {
    expect(() => changes(directory, directory)).toThrow('No shader snapshots')
    writeFileSync(before, JSON.stringify([first, first, second]))
    writeFileSync(after, JSON.stringify([second, renamed, first]))
    expect(changes(before, directory)).toEqual([])
    writeFileSync(after, JSON.stringify([first, second, renamed.replace(fragment, vertex)]))
    expect(changes(before, after).join('\n')).toContain('- mesh')
    expect(changes(before, after).join('\n')).toContain('+ renamed')
    writeFileSync(after, JSON.stringify([first, second]))
    expect(changes(before, after)).toHaveLength(1)
    expect(changes(after, before)).toHaveLength(1)
    writeFileSync(after, JSON.stringify([first, first, second.replace('webgl2', 'webgpu')]))
    expect(changes(before, after)).toHaveLength(2)
    writeFileSync(after, JSON.stringify(['webgl2 | draw | invalid']))
    expect(() => changes(before, after)).toThrow('Invalid shader')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
