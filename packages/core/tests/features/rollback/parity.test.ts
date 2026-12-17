import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Each game registers a different trait called player. Give each a fresh registry and the workspace package paths.
for (const folder of ['create-automata/template', 'shell/tests/fixtures/test-game']) {
  test(`${folder} survives a restore at a random tick`, () => {
    const root = resolve(import.meta.dir, '../../../../..')
    const report = execFileSync(
      process.execPath,
      ['--tsconfig-override', 'tsconfig.json', fileURLToPath(import.meta.resolve('./fixture.ts')), folder],
      { cwd: root, encoding: 'utf8' },
    )
    expect(report).toContain('50 restores matched')
    if (folder.includes('test-game')) console.log(report.trim())
  }, 30_000)
}
