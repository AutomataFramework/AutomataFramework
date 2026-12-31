import { create } from '../packages/create-automata/src/index.ts'
import { afterAll, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { coreKinds } from '../packages/core/src/index.ts'
import { scene2D } from '../packages/2d/src/index.ts'
import { figureKinds, sceneKinds } from '../packages/3d/src/scene.ts'
import { appearanceKinds, commands as characters } from '../packages/characters/src/author.ts'
import { commands as builder, sectorsKinds } from '../packages/world-builder/src/index.ts'
import { assetCommands } from '../packages/tools/src/asset-acquire/command.ts'
import { reportName } from '../packages/tools/src/playtest/coldplay/report.ts'
import { loadCommands } from '../packages/tools/src/commands/builtins.ts'
import { publicApi } from '../scripts/characterization/inventory.ts'
import { destinations, marker, outputs } from '../scripts/sync-skills.ts'
import { compileExamples } from './compile-examples.ts'

const read = (file: string) => readFileSync(file, 'utf8')
const names = readdirSync('skills').toSorted()
const files = names.map((name) => 'skills/' + name + '/SKILL.md')
const pages = (dir: string) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => statSync(join(dir, file)).isFile())
    .map((file) => dir + '/' + file.replaceAll('\\', '/'))
    .toSorted()

test('every generated copy and packed page matches its source', () => {
  const expected = outputs()
  expect(pages('skills')).toEqual(files)
  for (const dir of [...destinations, 'packages/tools/docs']) {
    expect(pages(dir)).toEqual([...expected.keys()].filter((file) => file.startsWith(dir + '/')).toSorted())
  }
  for (const [file, text] of expected) {
    const actual = read(file)
    expect(actual === text, file + ' differs. Run node scripts/sync-skills.ts').toBe(true)
    if (file.endsWith('/SKILL.md')) {
      expect(actual).toContain(marker)
      expect(actual.replace(marker + '\n', '')).toBe(read('skills/' + file.split('/skills/')[1]))
    }
  }
})

test('the router covers every skill in under 100 lines', () => {
  const router = read('skills/automata-core/SKILL.md')
  expect(router.trimEnd().split('\n').length).toBeLessThan(100)
  const rows = Array.from(router.matchAll(/^\| [^|]+ \| `([\w-]+)` \|$/gm), (match) => match[1])
  expect(rows.toSorted()).toEqual(names.filter((name) => name !== 'automata-core'))
})

test('discovery pins the draft schema, front matter and raw SHA-256 of every skill', () => {
  const index = JSON.parse(read('site/.well-known/agent-skills/index.json'))
  expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json')
  expect(index.skills).toEqual(
    names.map((name) => {
      const url = '/skills/' + name + '/SKILL.md'
      const bytes = readFileSync(url.slice(1))
      const [start, title, summary, end] = bytes.toString().split('\n')
      expect([start, title, end]).toEqual(['---', 'name: ' + name, '---'])
      expect(summary).toMatch(/^description: Use when \S.+/)
      return {
        name,
        type: 'skill-md',
        description: summary!.slice(13),
        url,
        digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
      }
    }),
  )
})

test('the short index lists each public page once and the full index joins the guides to the cheatsheet', () => {
  const docs = pages('docs/guides').filter((file) => file.endsWith('.md'))
  const links = Array.from(read('llms.txt').matchAll(/^- \[.+?\]\(([^)]+)\)/gm), (match) => match[1])
  expect(links).toEqual(['docs/cheatsheet.md', ...docs, ...pages('docs/api'), ...files])
  expect(read('llms-full.txt')).toBe(
    ['docs/cheatsheet.md', ...docs].map((file) => read(file).trimEnd()).join('\n\n') + '\n',
  )
})

test('T19: root AGENTS.md links to llms.txt and existing game-making skills', () => {
  const links = Array.from(read('AGENTS.md').matchAll(/\[[^\]]+\]\(([^)]+)\)/g), (match) => match[1]!)
  expect(links).toContain('llms.txt')
  for (const name of ['automata-core', 'build-a-game', 'run-the-gauntlet', 'reimagine-this']) {
    expect(links).toContain('skills/' + name + '/SKILL.md')
  }
  for (const link of links) {
    if (link.startsWith('skills/') && link.endsWith('/SKILL.md')) expect(statSync(link).isFile(), link).toBe(true)
  }
})

test('the lighting and palette samples come from Lantern Bay', () => {
  const scene = read('skills/author-2d-scene/SKILL.md')
  const source = read('examples/lit2d/src/art.ts') + read('examples/lit2d/src/main.ts')
  const samples = Array.from(scene.matchAll(/^\x60{3}ts\n([^]*?)^\x60{3}/gm))
  expect(samples.length).toBeGreaterThan(0)
  for (const [, sample] of samples) {
    const excerpt = sample!.replace('const planes =', 'planes:').replace(/\s+/g, ' ').trim()
    expect(source.replace(/\s+/g, ' ')).toContain(excerpt)
  }
})

test('skill examples compile against installed declarations', () => compileExamples(files), 60_000)

const starter = mkdtempSync(join(tmpdir(), 'starter-skills-'))
afterAll(() => rmSync(starter, { recursive: true, force: true }))
test('every skill teaches real command pairs first and names public exports, kinds and starter files', async () => {
  create(starter, 'packages/create-automata/template', '1.0.0')
  const scripts = JSON.parse(read(starter + '/package.json')).scripts
  const builtins = await loadCommands(resolve(starter))
  const commands = [...builtins, ...characters, ...builder, ...assetCommands([])]
  const api = publicApi()
  const symbols = new Set(Object.values(api).flat())
  const kinds = new Set(
    Object.keys({ ...coreKinds, scene2D, ...figureKinds, ...sceneKinds, ...appearanceKinds, ...sectorsKinds }),
  )
  const paths = new Set(pages(starter).map((path) => path.slice(starter.length + 1)))
  for (const file of files) {
    const text = read(file)
    const gauntlet = file === 'skills/run-the-gauntlet/SKILL.md'
    const first = text.split('Hand-edit JSON')[0]!
    expect(text, file).toContain('Hand-edit JSON')
    expect(text, file).toContain('Nano Stores')
    for (const name of ['create', 'delete', 'edit', 'rename', 'press', 'new']) {
      const command = builtins.find((item) => item.name === name)!
      expect(first, file).toContain('`npm run ' + name + '` (`' + command.tool + '`)')
    }
    for (const [name] of text.matchAll(/@automataframework\/[\w/-]+/g))
      expect(Object.hasOwn(api, name!), file + ': ' + name).toBe(true)
    for (const [, call, declared] of text.matchAll(/`(\w+)\(|(?:export|function) `(\w+)`/g))
      expect(symbols.has((call ?? declared)!), file + ': ' + (call ?? declared)).toBe(true)
    for (const [, name, entry] of text.matchAll(/`(\w+)`\s+(?:from|in) (@automataframework\/[\w/-]+)/g))
      expect(api[entry!], file).toContain(name!)
    for (const [, name] of text.matchAll(/(?:kind `|npm run (?:create|delete) -- |"kind": ")([\w-]+)/g))
      if (name !== 'image' && name !== 'wave') expect(kinds.has(name!), file + ': ' + name).toBe(true)
    for (const [, line] of text.matchAll(/(?:`|^)(?:npx )?automata ([^`\n]+)/gm)) {
      if (line === '--help') continue
      if (gauntlet && (line === 'playtest fairness' || line === 'playtest all')) {
        expect(text).toContain('Use fairness and all below only if automata playtest --help lists them.')
        expect(builtins.some(({ name }) => name === 'playtest coldplay')).toBe(true)
        continue
      }
      expect(
        commands.some(({ name }) => line === name || line!.startsWith(name + ' ')),
        file + ': ' + line,
      ).toBe(true)
    }
    for (const [, span = ''] of text.matchAll(/`([^`\n]+)`/g)) {
      if (span.startsWith('npm run ')) expect(Object.hasOwn(scripts, span.split(' ')[2]!), span).toBe(true)
      if (/^\w+_\w+$/.test(span))
        expect(
          commands.some(({ tool }) => tool === span),
          span,
        ).toBe(true)
      if (gauntlet && span === reportName) expect(builtins.some(({ tool }) => tool === 'playtest_coldplay')).toBe(true)
      else if (/^[\w./-]+\.(ts|js|md|json|html|png)$/.test(span)) expect(paths.has(span), span).toBe(true)
    }
  }
}, 60_000)
