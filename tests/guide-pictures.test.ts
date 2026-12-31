import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

test('Every guide links its picture, source and shot command', () => {
  const root = 'docs/guides/'
  const states: Record<string, { game: string; source: string; size: string; tick: number }> = JSON.parse(
    readFileSync(root + 'states.json', 'utf8'),
  )
  const guides = readdirSync(root)
    .filter((file) => file.endsWith('.md'))
    .toSorted()
  expect(guides.length).toBe(18)
  expect(guides).toEqual(
    Object.keys(states)
      .map((id) => id + '.md')
      .toSorted(),
  )
  const preview = readFileSync('scripts/preview.ts', 'utf8')
  const command = readFileSync('packages/tools/src/play-commands/shot.ts', 'utf8')
  expect(command).toContain('export const shot')
  expect(readFileSync('packages/tools/src/commands/builtins.ts', 'utf8')).toContain("name: 'shot'")
  for (const [name, state] of Object.entries(states)) {
    const page = readFileSync(root + name + '.md', 'utf8')
    expect(page.match(/!\[.*?\]\(.*?\)/g)).toHaveLength(1)
    expect(page).toContain('](pictures/' + name + '.png)')
    const bytes = readFileSync(root + 'pictures/' + name + '.png')
    expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
    expect(page).toContain('[`' + name + '`](states.json)')
    expect(page).toContain('](../../' + state.source + ')')
    expect(existsSync(state.source), state.source).toBe(true)
    expect(preview).toContain("'" + state.game + "'")
    expect(page).toContain('automata shot --tick ' + state.tick + ' --size ' + state.size + ' --file ' + name + '.png')
  }
})
