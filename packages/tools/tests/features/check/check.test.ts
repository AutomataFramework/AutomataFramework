// Criterion 23 and review focus 5: the theme's contrast, keys, every word in every language, and the skills in step.
import { encodePng } from '@automataframework/art'
import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { softColours, themeProblems } from '../../../src/check-look/contrast.ts'
import { skillProblems } from '../../../src/check-words/packages/skills.ts'
import { cli, mcp, templateGame } from '../../lib/tools.ts'

const write = (dir: string, file: string, value: unknown): void => {
  mkdirSync(join(dir, file, '..'), { recursive: true })
  writeFileSync(join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2))
}

/** The template game plus a theme, a menu screen and words in English and Spanish. */
function gameWith(words: string, page = '#ffffff', es: Record<string, string> = { play: 'Jugar' }): string {
  const dir = templateGame()
  const manifest = JSON.parse(readFileSync(join(dir, 'public/automata.json'), 'utf8'))
  manifest.languages = ['en', 'es']
  // The starter has a menu of its own; this one, written below, takes its place.
  manifest.content = (manifest.content as { id: string }[]).filter((file) => file.id !== 'menu')
  manifest.content.push(
    { id: 'theme', kind: 'theme', path: 'config/theme.json' },
    { id: 'menu', kind: 'screen', path: 'screens/menu.json' },
  )
  write(dir, 'public/automata.json', manifest)
  write(dir, 'public/config/theme.json', {
    format: 1,
    id: 'theme',
    kind: 'theme',
    colours: {
      page,
      words,
      muted: '#555555',
      button: '#eeeeee',
      buttonWords: '#000000',
      primary: '#000000',
      primaryWords: '#ffffff',
      line: '#cccccc',
      focus: '#2f5bff',
      player: [],
    },
  })
  write(dir, 'public/screens/menu.json', {
    format: 1,
    id: 'menu',
    kind: 'screen',
    items: [{ type: 'button', id: 'go', label: 'play', does: 'new-game' }],
  })
  write(dir, 'messages/en.json', { play: 'Play' })
  write(dir, 'messages/es.json', es)
  return dir
}

test('check: command line: a theme at 4.4 to 1 fails naming both colours, and 4.5 passes', async () => {
  const hard = await cli(gameWith('#787878'), ['check'])
  expect(hard.code).toBe(1)
  expect(hard.said).toContain('public/config/theme.json, line ')
  expect(hard.said).toContain('#787878')
  expect(hard.said).toContain('#ffffff')
  expect(hard.said).toContain('4.41 to 1')
  const fine = await cli(gameWith('#767676'), ['check'])
  expect(fine.said).toBe('All good. The game is ready to play.')
  expect(fine.code).toBe(0)
})

test('check: MCP: the same theme fails as a tool, with the same words', async () => {
  const hard = await mcp(gameWith('#787878'), 'check_game')
  expect(hard.error).toBe(true)
  expect(hard.said).toContain('#787878')
  const fine = await mcp(gameWith('#767676'), 'check_game')
  expect(fine).toEqual({ error: false, said: 'All good. The game is ready to play.' })
})

test('check: a planted key fails, naming the file and line but never the key', async () => {
  const dir = gameWith('#000000')
  const secret = `sk-${'Zq81'.repeat(8)}`
  write(dir, 'src/notes.ts', `// remember\nconst key = '${secret}'\n`)
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('src/notes.ts, line 2: This looks like an API key.')
  expect(result.said).not.toContain(secret)
})

test('check: a word missing in Spanish fails, naming the file and the word', async () => {
  const result = await cli(gameWith('#000000', '#ffffff', {}), ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('messages/es.json, line 1: The word "play" is missing.')
})

test('check: a screen that names a word nobody wrote fails, naming the screen file and its line', async () => {
  const dir = gameWith('#000000')
  write(dir, 'messages/en.json', { start: 'Start' })
  write(dir, 'messages/es.json', { start: 'Empezar' })
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toMatch(/public\/screens\/menu\.json, line \d+: It names the word "play"/)
})

test('check: a screen whose small line over the title (above) names a word nobody wrote fails at that line', async () => {
  const dir = gameWith('#000000')
  write(dir, 'public/screens/menu.json', {
    format: 1,
    id: 'menu',
    kind: 'screen',
    above: 'notAWord',
    items: [{ type: 'button', id: 'go', label: 'play', does: 'new-game' }],
  })
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/screens/menu.json, line 5: It names the word "notAWord"')
})

/** The menu screen holding one drop-down (step 8, criterion 17), and what `automata check` says of it. */
async function checkedSection(...items: Record<string, unknown>[]): Promise<{ code: number; said: string }> {
  const dir = gameWith('#000000')
  write(dir, 'public/screens/menu.json', { format: 1, id: 'menu', kind: 'screen', items })
  return cli(dir, ['check'])
}
const playRow = { type: 'button', id: 'go', label: 'play', does: 'new-game' }

test('check: a drop-down inside a drop-down fails, naming the screen file and its line', async () => {
  const inner = { type: 'section', id: 'inner', label: 'play', items: [playRow] }
  // A row named "inner" comes first, so only the drop-down's own line is right (line 18, its "type", not 8). Since step
  // 9 the shell's screen kind is checked first, so the screen's own words say it.
  const result = await checkedSection(
    { ...playRow, id: 'inner' },
    { type: 'section', id: 'outer', label: 'play', items: [inner] },
  )
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/screens/menu.json, line 18: "type" cannot be "section" here.')
})

test('check: a drop-down with no rows fails, naming the screen file and its line', async () => {
  // A row of the same name comes first: the line is the drop-down's own "items", 16, never the row's, 8. Since step 9
  // the shell's screen kind is checked first, so the screen's own words say it.
  const result = await checkedSection(playRow, { type: 'section', id: 'go', label: 'play', items: [] })
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/screens/menu.json, line 16: "items" has 0 things, but needs at least 1.')
})

test("check: a drop-down's heading word (label or padLabel) nobody wrote fails at its line", async () => {
  const label = await checkedSection({ type: 'section', id: 'keys', label: 'notAWord', items: [playRow] })
  expect(label.code).toBe(1)
  expect(label.said).toContain('public/screens/menu.json, line 9: It names the word "notAWord"')
  const pad = await checkedSection({
    type: 'section',
    id: 'keys',
    label: 'play',
    padLabel: 'padWord',
    items: [playRow],
  })
  expect(pad.code).toBe(1)
  expect(pad.said).toContain('It names the word "padWord"')
  expect((await checkedSection({ type: 'section', id: 'keys', label: 'play', items: [playRow] })).code).toBe(0)
})

test('check: a skill changed by hand fails, and --fix puts it back', () => {
  const source = mkdtempSync(join(tmpdir(), 'skills-'))
  write(source, 'make-a-game/SKILL.md', '# Make a game\n')
  const dir = templateGame()
  write(dir, '.agents/skills/make-a-game/SKILL.md', '# Make a game\n')
  write(dir, '.claude/skills/make-a-game/SKILL.md', '# Make a game, my way\n')
  expect(skillProblems(dir, false, source)).toEqual([
    {
      file: '.claude/skills/make-a-game/SKILL.md',
      line: 1,
      message: 'This skill was changed by hand, so it is not the one the tools came with.',
      fix: 'Run npm run check -- --fix to put it back.',
    },
  ])
  const said: string[] = []
  expect(skillProblems(dir, true, source, (line) => said.push(line))).toEqual([])
  expect(said).toEqual(['Put back .claude/skills/make-a-game/SKILL.md.'])
  expect(readFileSync(join(dir, '.claude/skills/make-a-game/SKILL.md'), 'utf8')).toBe('# Make a game\n')
  expect(skillProblems(dir, false, source)).toEqual([])
})

test('check: a missing skill fails in both places agents look', () => {
  const source = mkdtempSync(join(tmpdir(), 'skills-'))
  write(source, 'add-a-screen/SKILL.md', '# Add a screen\n')
  expect(skillProblems(templateGame(), false, source).map((p) => p.file)).toEqual([
    '.agents/skills/add-a-screen/SKILL.md',
    '.claude/skills/add-a-screen/SKILL.md',
  ])
})

test('check: --fix on the command line is read as a yes', async () => {
  const result = await cli(gameWith('#000000'), ['check', '--fix'])
  expect(result).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

// One planted failure for each pair of colours the check reads. A 'bad' colour is close to its partner.
const planted = [
  ['words', 'page', { words: '#cccccc' }],
  ['muted', 'page', { muted: '#bbbbbb' }],
  ['muted', 'button', { muted: '#bbbbbb', page: '#000000' }],
  ['buttonWords', 'button', { buttonWords: '#dddddd' }],
  ['primaryWords', 'primary', { primaryWords: '#222222' }],
  ['focus', 'page', { focus: '#eeeeee' }],
  ['focus', 'button', { focus: '#d0d0d0', page: '#000000' }],
] as const

for (const [front, back, change] of planted) {
  test(`check: a theme with "${front}" hard to read on "${back}" fails naming both`, () => {
    const colours = { ...softColours, ...change }
    const text = JSON.stringify({ colours }, null, 2)
    const problems = themeProblems('public/config/theme.json', text, { colours })
    const named = problems.filter(
      (p) => p.message.includes(`"${front}" colour`) && p.message.includes(`"${back}" colour`),
    )
    expect(named).toHaveLength(1)
    expect(named[0]?.line).toBeGreaterThan(1)
    expect(themeProblems('t.json', '{}', { colours: softColours })).toEqual([])
  })
}

test('check: the shell look alone is fine, and a theme that sets only some colours is checked against the rest', () => {
  expect(themeProblems('t.json', '{}', {})).toEqual([])
  const dark = { colours: { page: '#171c24' } }
  // Dark page with the shell's own dark words: unreadable, so the check says so.
  expect(themeProblems('t.json', '{}', dark).map((p) => p.message)).toEqual([
    expect.stringContaining('"words" colour #131a22 on the "page" colour #171c24'),
    expect.stringContaining('"muted" colour #4c5866 on the "page" colour #171c24'),
  ])
})

test('check: a screen may name the shell words (Back, Settings) without the game writing them', async () => {
  const dir = gameWith('#000000')
  write(dir, 'public/screens/menu.json', {
    format: 1,
    id: 'menu',
    kind: 'screen',
    title: 'play',
    back: true,
    items: [{ type: 'button', id: 'go', label: 'settings', does: 'settings' }],
  })
  expect((await cli(dir, ['check'])).code).toBe(0)
})

test('check: a screen may name gameName, the game’s own name from automata.json, without the game writing it', async () => {
  const dir = gameWith('#000000')
  write(dir, 'public/screens/menu.json', {
    format: 1,
    id: 'menu',
    kind: 'screen',
    title: 'gameName',
    items: [{ type: 'button', id: 'go', label: 'play', does: 'new-game' }],
  })
  expect(await cli(dir, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

test('check: short palettes and marks warn without failing, dark surfaces fail with the colour and ratio', async () => {
  const dir = gameWith('#111111')
  const path = 'public/screens/flow.json'
  const flow = JSON.parse(readFileSync(join(dir, path), 'utf8'))
  flow.players = { least: 1, most: 4 }
  flow.screens.together = { screen: 'join', on: { start: 'play', back: 'menu' } }
  write(dir, path, flow)
  const theme = {
    format: 1,
    id: 'theme',
    kind: 'theme',
    playerMarks: ['circle', 'square'],
    colours: { player: ['#111111', '#222222'] },
  }
  write(dir, 'public/config/theme.json', theme)
  const short = await cli(dir, ['check'])
  expect(short.code).toBe(0)
  expect(short.said).toContain('Player 3 and Player 4')
  expect(short.said).toContain('marks')
  expect(short.said).toContain('normal colours')
  write(dir, 'public/config/theme.json', { ...theme, playerMarks: ['circle'], colours: {} })
  const partial = await cli(dir, ['check'])
  expect(partial.said).toContain('Player 2, Player 3, and Player 4')
  expect(partial.said).not.toContain('normal colours')
  write(dir, 'public/config/theme.json', { ...theme, colours: { page: '#1e2b55', button: '#202020' } })
  const dark = await cli(dir, ['check'])
  expect(dark.code).toBe(1)
  expect(dark.said).toContain('normal Player 4 colour #a21caf on page #1e2b55')
  expect(dark.said).toContain('blue Player 4 colour #1f2937 on button #202020')
  expect(dark.said).toContain('at least 3 to 1')
})

test('A-31c check resolves nested skin names and compares state pictures in pixels', async () => {
  const dir = gameWith('#000000')
  const publicFile = (name: string) => JSON.parse(readFileSync(join(dir, 'public', name), 'utf8'))
  const manifest = publicFile('automata.json')
  const theme = publicFile('config/theme.json')
  const menu = publicFile('screens/menu.json')
  const picture = (id: string, width: number, height: number) =>
    writeFileSync(join(dir, 'public', id + '.png'), encodePng(width, height, new Uint8Array(width * height * 4)))
  for (const id of ['face', 'hot']) manifest.assets.push({ id, kind: 'image', path: id + '.png' })
  picture('face', 14, 16)
  picture('hot', 16, 14)
  write(dir, 'public/automata.json', manifest)
  theme.skins = {
    brass: {
      picture: 'face',
      edges: { top: 3, right: 3, bottom: 3, left: 3 },
      states: { hover: 'hot', pressed: 'face', focus: 'face', disabled: 'face' },
    },
  }
  write(dir, 'public/config/theme.json', theme)
  const button = { ...menu.items[0], skin: 'stone' }
  const panel = { type: 'panel', id: 'group', skin: 'paper', items: [button] }
  menu.items = [panel]
  write(dir, 'public/screens/menu.json', menu)
  const bad = await cli(dir, ['check'])
  expect(bad.code).toBe(1)
  expect(bad.said).toContain('Unknown skin "paper"')
  expect(bad.said).toContain('Unknown skin "stone"')
  expect(bad.said).toContain('16 × 14')
  expect(bad.said).toContain('14 × 16')
  panel.skin = button.skin = 'brass'
  write(dir, 'public/screens/menu.json', menu)
  picture('hot', 14, 16)
  expect((await cli(dir, ['check'])).said).toBe('All good. The game is ready to play.')
  theme.skins.brass.states.disabled = 'absent'
  write(dir, 'public/config/theme.json', theme)
  const missing = await cli(dir, ['check'])
  expect(missing.code).toBe(1)
  expect(missing.said).toContain('absent')
})

test('A-31c check reads skin headers and requires a centre pixel on both axes', async () => {
  const dir = gameWith('#000000')
  const root = join(dir, 'public')
  const manifest = JSON.parse(readFileSync(join(root, 'automata.json'), 'utf8'))
  const pictures = {
    'plain.svg': Buffer.from('<svg width="14" height="16"/>'),
    'units.svg': Buffer.from("<svg height='16px' width='14px'/>"),
    'still.gif': Buffer.from('4749463839610e001000', 'hex'),
    'photo.jpg': Buffer.from('ffd8ffffe000040000ffd2ff01ffffc0000b080010000e01011100ffd9', 'hex'),
    'tile.webp': Buffer.from('524946461600000057454250565038580a000000000000000d00000f0000', 'hex'),
  }
  const edges = { top: 8, bottom: 7, left: 6, right: 7 }
  const skins = Object.fromEntries(
    Object.entries(pictures).map(([path, bytes]) => {
      const id = path.split('.')[0]!
      manifest.assets.push({ id, kind: 'image', path })
      writeFileSync(join(root, path), bytes)
      return [id, { picture: id, edges, states: { hover: 'still' } }]
    }),
  )
  write(dir, 'public/automata.json', manifest)
  const save = () => write(dir, 'public/config/theme.json', { format: 1, id: 'theme', kind: 'theme', skins })
  save()
  expect((await cli(dir, ['check'])).said).toBe('All good. The game is ready to play.')
  skins['photo']!.edges = { ...edges, right: 8 }
  skins['tile']!.edges = { ...edges, bottom: 9 }
  save()
  const bad = await cli(dir, ['check'])
  expect(bad.code).toBe(1)
  expect(bad.said).toContain('Skin "photo" edges')
  expect(bad.said).toContain('Skin "tile" edges')
})
