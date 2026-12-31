import { afterAll, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  symlinkSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as drawing from '../../../../2d/src/index.ts'
import { commands as builder } from '../../../../world-builder/src/index.ts'
import * as core from '@automataframework/core'
import { install3D } from '../../lib/install-3d.ts'
import { create } from '../../../../create-automata/src/index.ts'
import { places, skillProblems } from '../../../src/check-words/packages/skills.ts'
import { loadCommands } from '../../../src/commands/registry.ts'
import { cli, mcp } from '../../lib/tools.ts'

const tools = join(import.meta.dir, '../../..')
const source = join(tools, 'skills')
const starter = join(tools, '../create-automata')
const template = join(starter, 'template')
const templates = ['template', 'template-3d']
const root = mkdtempSync(join(tmpdir(), 'starter-skills-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
function make(name: string) {
  const folder = join(root, name)
  create(folder, template, '1.0.0')
  return folder
}
const generated = templates.map((base) => {
  const folder = join(root, base)
  create(folder, join(starter, base), '1.0.0')
  return folder
})
const game = make('square-hunt')
const commands = await loadCommands(game)
const read = (path: string) => readFileSync(join(game, path), 'utf8')
const scripts = JSON.parse(read('package.json')).scripts as Record<string, string>
const skills = [
  'author-2d-scene',
  'author-a-character',
  'automata-core',
  'brief-an-asset',
  'build-a-game',
  'build-a-piece',
  'build-an-environment',
  'choose-a-look',
  'code-or-json',
  'direct-a-performance',
  'dress-with-anatomy',
  'find-an-example',
  'import-a-clip',
  'inspect-before-showing',
  'make-pixel-art',
  'prepare-a-prop',
  'prepare-a-sound',
  'prepare-a-texture',
  'reimagine-this',
  'run-the-gauntlet',
  'use-the-tools',
  'where-things-go',
]
const skillPath = (name: string) => `.agents/skills/${name}/SKILL.md`
const guidance = ['AGENTS.md', ...skills.map(skillPath)]
const files = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => statSync(join(folder, file)).isFile())
    .map((file) => file.replaceAll('\\', '/'))
    .toSorted()
const ready = 'All good. The game is ready to play.'

const skillFiles = files(source)
function expectSkillCopies(folder: string) {
  for (const place of places) {
    for (const file of skillFiles) {
      const path = join(folder, place, file)
      expect(readFileSync(path), `${file}: Run node scripts/sync-skills.ts`).toEqual(readFileSync(join(source, file)))
    }
  }
}

test("the starter's skills are the tools' own, in both places", () => {
  expect(skillFiles).toEqual(skills.map((name) => `${name}/SKILL.md`))
  for (const folder of generated) {
    for (const place of places) expect(files(join(folder, place))).toEqual(skillFiles)
    expectSkillCopies(folder)
  }
})

function packed(cwd: string): string[] {
  const output = execFileSync('npm', ['pack', '--offline', '--dry-run', '--json', '--ignore-scripts'], {
    cwd,
    encoding: 'utf8',
    timeout: 15_000,
  })
  return JSON.parse(output)[0].files.map(({ path }: { path: string }) => path)
}

test('npm pack includes the shared starter files and tools skills', () => {
  const fromTools = packed(tools)
  const fromStarter = packed(starter)
  for (const file of ['README.md', 'QUEUE.md']) expect(fromStarter).toContain('shared/wiki/' + file)
  for (const file of files(join(starter, 'shared/screens'))) expect(fromStarter).toContain('shared/screens/' + file)
  for (const file of ['AGENTS.md', 'CLAUDE.md', '.mcp.json']) expect(fromStarter).toContain(`template/${file}`)
  for (const file of skillFiles) {
    expect(fromTools).toContain(`skills/${file}`)
    expect(fromStarter).toContain(`shared/skills/${file}`)
  }
}, 35_000)

test('check: a game as made has every skill and is all good', async () => {
  expect(skillProblems(game, false)).toEqual([])
  expect(await cli(game, ['check'])).toEqual({ code: 0, said: ready })
  expect(await mcp(game, 'check_game')).toEqual({ error: false, said: ready })
})

// Share a pristine, fully built room. Each repair gets its own writable copy.
const room = join(root, 'room')
let installed: Promise<void> | undefined
async function repairGame(base: string, name: string) {
  const folder = join(root, name + '-' + base)
  if (base === 'template-3d') {
    if (!installed) {
      create(room, join(starter, base), '1.0.0')
      installed = install3D(room)
    }
    await installed
    const modules = join(room, 'node_modules')
    cpSync(room, folder, { recursive: true, filter: (path) => path !== modules })
    symlinkSync(modules, join(folder, 'node_modules'), 'junction')
  } else create(folder, join(starter, base), '1.0.0')
  return folder
}

for (const base of templates)
  test(
    `RST-69 check --fix restores changed skills in ${base}`,
    async () => {
      const folder = await repairGame(base, 'repair')
      const page = join(folder, 'docs/wiki/README.md')
      const queue = join(folder, 'docs/wiki/QUEUE.md')
      writeFileSync(page, 'My own notes')
      rmSync(queue)
      const guide = readFileSync(join(folder, 'AGENTS.md'), 'utf8')
      for (const file of skillFiles) expect(guide).toContain(`\`.agents/skills/${file}\``)
      for (const place of places) {
        for (const file of skillFiles) writeFileSync(join(folder, place, file), 'old')
      }
      expect((await cli(folder, ['check'])).code).toBe(1)
      expect((await cli(folder, ['check', '--fix'])).code).toBe(0)
      expectSkillCopies(folder)
      expect(readFileSync(page, 'utf8')).toBe('My own notes')
      expect(existsSync(queue)).toBe(false)
    },
    base === 'template-3d' ? 30_000 : undefined,
  )

for (const base of templates)
  test(
    `RST-69 check names and repairs missing and changed character skills in ${base}`,
    async () => {
      const folder = await repairGame(base, 'characters')
      for (const place of places) {
        rmSync(join(folder, place, 'author-a-character/SKILL.md'))
        writeFileSync(join(folder, place, 'direct-a-performance/SKILL.md'), 'old')
      }
      const result = await cli(folder, ['check'])
      expect(result.code).toBe(1)
      for (const place of places) {
        expect(result.said).toContain(`${place}/author-a-character/SKILL.md, line 1: This skill is missing.`)
        expect(result.said).toContain(`${place}/direct-a-performance/SKILL.md, line 1: This skill was changed`)
      }
      expect((await cli(folder, ['check', '--fix'])).code).toBe(0)
      expectSkillCopies(folder)
      expect(await cli(folder, ['check'])).toEqual({ code: 0, said: ready })
    },
    base === 'template-3d' ? 30_000 : undefined,
  )

test('check: a game with no skills folder is not asked for any, and --fix gives it them', async () => {
  const folder = make('no-skills')
  for (const place of places) rmSync(join(folder, place), { recursive: true })
  expect(await cli(folder, ['check'])).toEqual({ code: 0, said: ready })
  for (const place of places) expect(existsSync(join(folder, place))).toBe(false)
  expect((await cli(folder, ['check', '--fix'])).code).toBe(0)
  for (const place of places) expect(files(join(folder, place))).toEqual(skillFiles)
  expect(skillProblems(folder, false)).toEqual([])
})

for (const place of places)
  test(`check: missing ${place} and a changed skill are repaired without losing personal files`, () => {
    const folder = make(place.startsWith('.agents') ? 'agents' : 'claude')
    const other = places.find((name) => name !== place)!
    rmSync(join(folder, place), { recursive: true })
    const changed = `${other}/use-the-tools/SKILL.md`
    const personal = join(folder, other, 'notes.md')
    writeFileSync(personal, 'keep')
    writeFileSync(join(folder, changed), 'old')
    const missing = skillFiles.map((file) => `${place}/${file}`)
    expect(
      skillProblems(folder, false)
        .map(({ file }) => file)
        .toSorted(),
    ).toEqual([...missing, changed].toSorted())
    expect(skillProblems(folder, true)).toEqual([])
    expect(skillProblems(folder, false)).toEqual([])
    expect(readFileSync(personal, 'utf8')).toBe('keep')
  })

test('every skill says when to use it and stays short', () => {
  for (const path of guidance) {
    const lines = read(path).replace(/\n$/, '').split('\n')
    expect(lines.length, path).toBeLessThanOrEqual(path === 'AGENTS.md' ? 60 : 80)
    for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(120)
  }
  for (const name of skills) {
    const path = skillPath(name)
    expect(read('AGENTS.md')).toContain(`\`${path}\``)
    const [start, title, description = '', end] = read(path).split('\n')
    expect([start, title, end]).toEqual(['---', `name: ${name}`, '---'])
    expect(description).toMatch(/^description: Use when .{31,191}$/)
    expect(description.slice('description: '.length)).not.toContain(': ')
  }
})

test("every command and MCP tool is in the tools skill and the game's scripts", () => {
  const text = read(skillPath('use-the-tools'))
  const rows = text.split('\n').filter((line) => line.startsWith('| `npm run '))
  const direct = commands.filter(({ name }) => name.startsWith('asset '))
  expect(direct.map(({ tool }) => tool).toSorted()).toEqual([
    'asset_adapters',
    'asset_brief',
    'asset_fetch',
    'asset_generate',
  ])
  for (const { name, tool } of direct) expect(text).toContain(`| \`automata ${name}\` | \`${tool}\` |`)
  expect(rows.length + direct.length).toBe(commands.length)
  for (const { name, tool } of commands.filter((command) => !direct.includes(command))) {
    expect(
      rows.some((line) => line.startsWith(`| \`npm run ${name}\` | \`${tool}\` |`)),
      name,
    ).toBe(true)
    const script = name.split(' ')[0]!
    expect(scripts[script]).toBe(`automata ${script}`)
  }
})

const packTools = [
  'environment_check',
  'environment_build',
  'environment_light',
  'anatomy_list',
  'anatomy_audit',
  'asset_prepare',
  'asset_inspect',
  'asset_place',
  'asset_list',
  'asset_budget',
  'clip_import',
  'splats_scatter',
  'inspect_frames',
  'inspect_compare',
  'measure_frames',
  'figure_limits',
  'figure_check',
  'figure_author',
  'figure_record',
  'figure_pose',
]

test('the tools skill pairs every optional command with its pack tool', () => {
  const text = read(skillPath('use-the-tools'))
  for (const name of ['world-builder', 'characters']) expect(text).toContain('@automataframework/' + name)
  for (const tool of packTools) {
    const command = tool.replace(/_frames$/, '').replace('_', ' ')
    expect(text).toContain(`| \`automata ${command}\` | \`${tool}\` |`)
  }
})

const examples = [
  'a-day-in-town',
  'change-it-live',
  'checkpoints-and-doors',
  'find-the-way',
  'game-rules',
  'little-helpers',
  'move-with-anything',
  'music-and-sounds',
  'one-more-episode',
  'open-a-window',
  'page-around-the-game',
  'play-online',
  'play-together',
  'record-and-replay',
  'save-and-come-back',
  'say-hello',
  'settings-for-everyone',
  'signs-and-fair-play',
  'take-a-hit',
  'wide-world',
].map((name) => `core/${name}`)

test('the example index names each example once, by its public name', () => {
  const rows = read(skillPath('find-an-example'))
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
  expect(rows.map((line) => line.match(/^\| [^|]+ \| `([a-z0-9-]+\/[a-z0-9-]+)` \|$/)?.[1]).toSorted()).toEqual(
    examples,
  )
})

test('everything a skill or the guide names is really there', () => {
  for (const file of guidance) {
    const text = read(file).replace(/```[^]*?```/g, '')
    for (const [, span = ''] of text.matchAll(/`([^`\n]+)`/g)) {
      if (span.startsWith('{"action":"read"')) {
        expect(existsSync(join(tools, 'docs', JSON.parse(span).path)), span).toBe(true)
      } else if (span.startsWith('npm run ')) {
        const name = span.split(' ')[2]!
        expect(Object.hasOwn(scripts, name), span).toBe(true)
        const command = commands.find((entry) => entry.name === name)
        for (const [, flag] of span.matchAll(/--([\w-]+)/g)) expect(command?.input.shape, span).toHaveProperty(flag!)
      } else if (/\/|\.(json|ts|md|html|png)$/.test(span)) {
        if (file === skillPath('find-an-example') && span.startsWith('packages/examples-3d/'))
          expect(existsSync(join(tools, '../..', span)), span).toBe(true)
        else if (!examples.includes(span) && !/^(plays|shots|dist)\/|<[^>]+>/.test(span))
          expect(existsSync(join(game, span)), span).toBe(true)
      } else if (/^\w+_\w+$/.test(span))
        expect(
          commands.some(({ tool }) => tool === span) ||
            (file === skillPath('use-the-tools') && [...packTools, 'validate_template'].includes(span)) ||
            (file === skillPath('import-a-clip') &&
              builder.some(({ name, tool }) => name === 'clip import' && tool === span)) ||
            (file === skillPath('make-pixel-art') && span === 'asset_prepare'),
          span,
        ).toBe(true)
      else if (span.endsWith('()')) expect({ ...core, ...drawing }, span).toHaveProperty(span.slice(0, -2))
    }
  }
})

test('every JSON block in a skill is plain JSON', () => {
  const blocks = skills.flatMap((name) => Array.from(read(skillPath(name)).matchAll(/```json\n([^]*?)```/g)))
  expect(blocks.length).toBeGreaterThan(0)
  const values = blocks.map(([, block]) => JSON.parse(block!))
  expect(values).toContainEqual(JSON.parse(read('public/content/yard.json')))
})

test('nothing private, unfinished or local is in what a game is made with', () => {
  for (const file of files(game)) expect(read(file), file).not.toMatch(/__[A-Z][A-Z_]*__/)
  for (const file of [...guidance, 'CLAUDE.md', '.mcp.json', 'docs/wiki/README.md', 'docs/wiki/QUEUE.md']) {
    const text = read(file)
    expect(text, file).not.toMatch(/TODO|TBD|FIXME|\/Users\/|\/home\/|file:|localhost|\.\.\/|127\.0\.0\.1/i)
    expect(text, file).not.toMatch(/\b(claude|codex|openai|anthropic|gemini|gpt|notion|generated by|co-authored-by)\b/i)
    const links = text.replaceAll('uid://', '').match(/[a-z][\w+.-]*:\/\/[^\s>)]+/gi) ?? []
    expect(links, file).toEqual(
      file === skillPath('find-an-example')
        ? [
            'https://github.com/AutomataFramework/AutomataFrameworkExamples/tree/af90997bd204809639cee6edda1e0f3afa1d4262',
            'https://github.com/AutomataFramework/AutomataFramework/tree/bcb4c2d10814911b2217d757e7f66a56bd5ec245/packages',
          ]
        : [],
    )
  }
})

test('RST-69 and RST-82 both starters teach the public look adapters', () => {
  const guide = read(skillPath('choose-a-look'))
  for (const term of [
    'createLook(vintage',
    'createLook(modern',
    'module3D',
    'stage.look',
    'tierBudgets',
    'LookSettings',
    'lookPresets',
    'setLook',
    "textures: 'palette'",
    'parametric grade',
    'moods3D',
    'Less motion',
    'RST-45',
    'RST-46',
    'RST-47',
  ])
    expect(guide).toContain(term)
  expect(guide).not.toMatch(/apiKey|sdk/i)
  for (const folder of generated) {
    expect(readFileSync(join(folder, 'AGENTS.md'), 'utf8')).toContain(skillPath('choose-a-look'))
    for (const place of places) expect(readFileSync(join(folder, place, 'choose-a-look/SKILL.md'), 'utf8')).toBe(guide)
  }
})
