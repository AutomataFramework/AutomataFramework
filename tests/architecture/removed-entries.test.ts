import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Example paths under examples-3d and recorded sample scene names
// identify games, not package entries.
test('repository callers use the single look entry', () => {
  const oldEntry = /(?:^|[^\w-])3d\/(?:vintage|modern)\b|(?:vintage|modern)Look/
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  const found = paths.split('\0').filter((path) => {
    if (
      !path ||
      path === 'CHANGELOG.md' ||
      path === 'scripts/migrate-look-entry.ts' ||
      path.startsWith('docs/superpowers/specs/')
    )
      return false
    const contents = readFileSync(path)
    return !contents.includes(0) && oldEntry.test(contents.toString())
  })
  expect(found).toEqual([])
}, 30000)
