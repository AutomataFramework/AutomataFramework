import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const audit = 'docs/superpowers/audits/a-33b/README.md'
const retired = ['base', 'characters', 'build'].map((name) => name + '-3d')
const rows = readFileSync(audit, 'utf8')
  .replaceAll('\r\n', '\n')
  .matchAll(/^\| `([^`]+)` \| \d+ \| `([a-f0-9]{64})` \| .+ \|$/gm)
const allowed = new Map<string, number>()
for (const [, file, digest] of rows) {
  const key = file + ':' + digest
  allowed.set(key, (allowed.get(key) ?? 0) + 1)
}
const allowedTotal = [...allowed.values()].reduce((sum, count) => sum + count, 0)

function unlisted(hits: string[]) {
  const remaining = new Map(allowed)
  return hits.filter((hit) => {
    const [, file, text] = /^(.+?):\d+:(.*)$/s.exec(hit)!
    const key = file + ':' + createHash('sha256').update(text!).digest('hex')
    const count = remaining.get(key) ?? 0
    if (count === 0) return true
    remaining.set(key, count - 1)
    return false
  })
}

function packageHits(output: string) {
  return output
    .replace(/\r?\n$/, '')
    .split(/\r?\n/)
    .filter(
      (hit) =>
        !/^(?:CHANGELOG\.md:|docs\/owner-rules\.md:|docs\/superpowers\/(?:specs|plans)\/.*\.md:)/.test(hit) &&
        !/^docs\/superpowers\/audits\/(?!a-33b\/).*\.md:/.test(hit),
    )
}

test('CRLF search results preserve each retired package hit', () => {
  const first = 'packages/game/src/index.ts:1:' + retired[0]
  const second = 'packages/game/src/index.ts:2:' + retired[1]
  expect(unlisted(packageHits(first + '\r\n' + second + '\r\n'))).toEqual([first, second])
})

test('only the recorded data lines and historical documents may name a retired package', () => {
  const search = spawnSync('git', ['grep', '--untracked', '-nIE', retired.join('|'), '--', '.'], { encoding: 'utf8' })
  expect(search.status, search.stderr).toBe(0)
  const hits = packageHits(search.stdout)
  expect(allowedTotal).toBe(4)
  expect(unlisted(hits)).toEqual([])
  expect(hits).toHaveLength(allowedTotal)
})

test('a recorded licence may move but cannot be copied, modified or duplicated', () => {
  const file = 'docs/examples/baseFigureTemplate3D.json'
  const licence = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .find((line) => line.includes(retired[0]!))!
  const moved = file + ':1:' + licence
  const duplicate = file + ':2:' + licence
  expect(unlisted([moved])).toEqual([])
  expect(unlisted([moved, duplicate])).toEqual([duplicate])
  const copied = 'packages/game/src/index.ts:1:' + licence
  const modified = moved + ' '
  expect(unlisted([copied, modified])).toEqual([copied, modified])
  for (const name of retired) {
    const hits = ['packages/game/src/index.ts:1:' + name, file + ':1:' + name]
    expect(unlisted(hits)).toEqual(hits)
  }
})
