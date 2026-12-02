// The owner's rule (2026-12-02 04:55 UTC, "I prefer we use full words"): `pnpm lint` refuses a one-letter type
// parameter in the packages, such as `Game<G>`, and lets a full word through, such as `Game<GameState>`.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = join(import.meta.dir, '..', '..')

function lint(code: string): { code: number; said: string } {
  // Inside a package (under its `node_modules`, which git ignores): the rule covers the packages.
  const dir = mkdtempSync(join(repo, 'packages', 'core', 'node_modules', '.cache-lint-'))
  const file = join(dir, 'sample.ts')
  writeFileSync(file, code)
  const run = spawnSync(join(repo, 'node_modules', '.bin', 'oxlint'), ['-c', join(repo, '.oxlintrc.json'), file], {
    cwd: repo,
    encoding: 'utf8',
  })
  return { code: run.status ?? -1, said: `${run.stdout}${run.stderr}` }
}

test('a one-letter type parameter is refused, in plain words naming it', () => {
  const said = lint(
    'export type Box<G> = { value: G }\nexport function first<T, K extends string>(list: T[], key: K) { return [list[0], key] }\n',
  )
  expect(said.code).not.toBe(0)
  expect(said.said).toContain('full-words')
  expect(said.said).toContain('"G"')
  expect(said.said).toContain('"T"')
  expect(said.said).toContain('"K"')
  const mapped = lint('export type Maybe<Shape> = { [K in keyof Shape]?: Shape[K] }\n')
  expect(mapped.said).toContain('"K"')
})

test('full words pass', () => {
  const said = lint(
    'export type Box<GameState> = { value: GameState }\nexport const first = <Item>(list: Item[]) => list[0]\n',
  )
  expect(said.said).not.toContain('full-words')
  expect(said.code).toBe(0)
})
