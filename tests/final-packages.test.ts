import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const audit = 'docs/superpowers/audits/a-33b/README.md'
const retired = ['base', 'characters', 'build'].map((name) => name + '-3d')
const rows = readFileSync(audit, 'utf8').matchAll(/^\| `([^`]+)` \| (\d+) \| `([a-f0-9]{64})` \| .+ \|$/gm)
const allowed = new Map([...rows].map(([, file, line, digest]) => [file + ':' + line, digest]))

function unlisted(hits: string[]) {
  return hits.filter((hit) => {
    const [, location, text] = /^(.+:\d+):(.*)$/.exec(hit)!
    return createHash('sha256').update(text!).digest('hex') !== allowed.get(location!)
  })
}

test('only the recorded data lines and historical documents may name a retired package', () => {
  const search = spawnSync('git', ['grep', '--untracked', '-nIE', retired.join('|'), '--', '.'], { encoding: 'utf8' })
  expect(search.status, search.stderr).toBe(0)
  const hits = search.stdout
    .replace(/\r?\n$/, '')
    .split('\n')
    .filter(
      (hit) =>
        !/^(?:CHANGELOG\.md:|docs\/owner-rules\.md:|docs\/superpowers\/(?:specs|plans)\/.*\.md:)/.test(hit) &&
        !/^docs\/superpowers\/audits\/(?!a-33b\/).*\.md:/.test(hit),
    )
  expect(allowed.size).toBe(4)
  expect(unlisted(hits)).toEqual([])
  expect(hits).toHaveLength(allowed.size)
})

test('a planted old name fails on another line or in a modified licence', () => {
  for (const name of retired) {
    const location = [...allowed.keys()][0]!
    const hits = [
      'packages/game/src/index.ts:1:' + name,
      location.replace(':42', ':43') + ':' + name,
      location + ':' + name,
    ]
    expect(unlisted(hits)).toEqual(hits)
  }
})
