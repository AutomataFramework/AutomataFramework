import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { create, gameId } from '../src/index.ts'

const template = join(import.meta.dir, '../template')
const fresh = (): string => mkdtempSync(join(tmpdir(), 'create-'))

test('a folder name becomes a game id', () => {
  expect(gameId('/x/My Game!')).toBe('my-game')
  expect(gameId('123')).toBe('')
})

test('it makes a game with its name and the packages at its own version', () => {
  const folder = join(fresh(), 'My-Game')
  expect(create(folder, template, '0.0.1-preview.7.sha-abc1234')).toBe('my-game')
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
  expect(manifest.name).toBe('my-game')
  expect(manifest.dependencies['@automataframework/core']).toBe('0.0.1-preview.7.sha-abc1234')
  expect(JSON.parse(readFileSync(join(folder, 'public/automata.json'), 'utf8')).name).toBe('My game')
  expect(existsSync(join(folder, '.gitignore'))).toBe(true)
  expect(existsSync(join(folder, '.github/workflows/pages.yml'))).toBe(true)
  expect(readFileSync(join(folder, 'src/game.ts'), 'utf8').split('\n').length).toBeLessThan(40)
})

test('both starters include a game wiki and five waiting ship rows', () => {
  for (const source of [template, template + '-3d']) {
    const folder = join(fresh(), 'square-hunt')
    create(folder, source, '1.0.0')
    const wiki = join(folder, 'docs/wiki')
    const page = readFileSync(join(wiki, 'README.md'), 'utf8')
    expect(page.split('\n')[0]).toBe('# Square hunt: game wiki')
    const headings = page.split('\n').filter((line) => line.startsWith('## '))
    for (const heading of [
      '1. Pillar',
      '3. Genre Feel Checklist',
      '11. Cut List',
      '12. Look Bar',
      '13. Ship checklist',
      '14. Decision Log',
      '15. Director Briefs',
    ])
      expect(headings).toContain('## ' + heading)
    const checklist = page.split('## 13. Ship checklist')[1]!.split('## 14. Decision Log')[0]!
    expect(checklist.match(/^- \[ \] /gm)).toHaveLength(5)
    const queue = readFileSync(join(wiki, 'QUEUE.md'), 'utf8')
    const rows = Array.from(queue.matchAll(/^\| (S\d+) \| M3 \| .* \| waiting \|$/gm), (match) => match[1])
    expect(rows).toEqual(['S1', 'S2', 'S3', 'S4', 'S5'])
  }
})

test('custom templates receive only their own files', () => {
  const source = fresh()
  writeFileSync(join(source, 'name.txt'), '__TITLE__')
  const folder = join(fresh(), 'custom-game')
  create(folder, source, '1.0.0')
  expect(existsSync(join(folder, 'docs/wiki'))).toBe(false)
  expect(readdirSync(folder)).toEqual(['name.txt'])
  expect(readFileSync(join(folder, 'name.txt'), 'utf8')).toBe('Custom game')
})

test('it never writes over a folder that has things in it', () => {
  const folder = fresh()
  writeFileSync(join(folder, 'mine.txt'), 'keep')
  expect(() => create(folder, template, '1.0.0')).toThrow('already has things in it')
  expect(() => create(join(fresh(), '99'), template, '1.0.0')).toThrow('starts with a letter')
  mkdirSync(join(folder, 'x'), { recursive: true })
})

test('C7: the game starts with startGame from the shell, never the old run, and brings its own words', () => {
  const folder = join(fresh(), 'my-game')
  create(folder, template, '1.0.0')
  const main = readFileSync(join(folder, 'src/main.ts'), 'utf8')
  expect(main).toContain("import { startGame } from '@automataframework/shell'")
  expect(main).not.toMatch(/\brun\b/)
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
  expect(manifest.dependencies['@automataframework/shell']).toBe('1.0.0')
  // Zero setup for words: no Paraglide project and no import of compiled words in the game's folder.
  expect(existsSync(join(folder, 'project.inlang'))).toBe(false)
  expect(main).not.toContain('paraglide')
})

test("it makes the agent guide, the skills in both places agents look, and the tools' address", () => {
  const folder = join(fresh(), 'square-hunt')
  create(folder, template, '1.0.0')
  const read = (name: string) => readFileSync(join(folder, name), 'utf8')
  expect(read('AGENTS.md').split('\n')[0]).toBe('# Square hunt')
  expect(read('CLAUDE.md')).toBe('Read AGENTS.md in this folder and follow it.\n\n@AGENTS.md\n')
  expect(JSON.parse(read('.mcp.json'))).toEqual({
    mcpServers: { automata: { command: 'npx', args: ['--no-install', 'automata', 'mcp'] } },
  })
  for (const skill of [
    'build-a-game',
    'where-things-go',
    'code-or-json',
    'use-the-tools',
    'find-an-example',
    'make-pixel-art',
    'inspect-before-showing',
    'reimagine-this',
    'run-the-gauntlet',
  ]) {
    for (const folderName of ['.agents', '.claude'])
      expect(read(`${folderName}/skills/${skill}/SKILL.md`)).toContain(`name: ${skill}\n`)
  }
})

test('RST-83 both games ignore intake, built output and .automata', () => {
  for (const source of [template, template + '-3d']) {
    const folder = join(fresh(), 'example')
    create(folder, source, '1.0.0')
    const lines = readFileSync(join(folder, '.gitignore'), 'utf8').split('\n')
    expect(lines).toContain('intake/')
    expect(lines).toContain('public/built/')
    expect(lines).toContain('.automata/')
  }
})
