import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../packages/examples-3d')
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name === 'node_modules') continue
  const folder = join(root, entry.name)
  const read = (path: string) => readFileSync(join(folder, path), 'utf8')
  const sourceFolder = join(folder, 'src')
  if (existsSync(sourceFolder)) {
    test(entry.name + ' avoids shell internals and custom controls', () => {
      for (const file of readdirSync(sourceFolder, { recursive: true, encoding: 'utf8' })) {
        if (!file.endsWith('.ts')) continue
        const source = read(join('src', file))
        expect(source, file).not.toContain('shell/src/')
        expect(source, file).not.toMatch(/\bcreateElement\s*\(\s*['"](button|header|footer|nav)['"]/i)
      }
    })
  }
  if (!existsSync(join(folder, 'index.html')) && !existsSync(join(sourceFolder, 'main.ts'))) continue
  test(entry.name + ' uses the public game shell', () => {
    const html = read('index.html')
    expect(html.trimEnd().split('\n').length).toBeLessThanOrEqual(15)
    expect(html).not.toMatch(/<(button|header|footer|nav|style)\b/i)
    expect(html).not.toMatch(/<link\b[^>]*\brel\s*=\s*(?:["'][^"']*\b)?stylesheet\b/i)
    const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    expect(files.filter((file) => /\.css$/i.test(file))).toEqual([])
    const main = read('src/main.ts')
    expect(main).toMatch(/import\s*\{[^}]*\bstartGame\b[^}]*\}\s*from\s*['"]@automataframework\/shell['"]/)
    expect(main).toMatch(/\bstartGame\s*\(/)
    expect(existsSync(join(folder, 'messages/en.json'))).toBe(true)
    for (const path of [
      'config/page',
      'config/controls',
      'screens/flow',
      'screens/hud',
      'screens/menu',
      'screens/pause',
      'screens/settings',
    ]) {
      expect(existsSync(join(folder, 'public', path + '.json')), path).toBe(true)
    }
  })
}

test('3D games share camera keys, shell navigation and device wording', () => {
  const examples = [
    'props',
    'camera',
    'orbit',
    'world',
    'pose',
    'capsule',
    'physics',
    'troupe',
    'looks',
    'modern',
    'figure',
    'sectors',
  ]
  for (const route of [...examples, '../create-automata/template-3d']) {
    const read = (path: string) => JSON.parse(readFileSync(join(root, route, 'public', path + '.json'), 'utf8'))
    const controls: { id: string; label: string; keys: string[] }[] = read('config/controls').actions
    const action = (id: string) => controls.find((control) => control.id === id)
    expect(action('look')?.keys, route).toEqual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])
    expect(action('recenter'), route).toMatchObject({ label: 'Center', keys: ['KeyC'] })
    if (action('walk')) expect(action('walk')?.label, route).toBe('Walk')
    if (action('move') && route !== 'troupe') expect(action('move')?.label, route).toBe('Move')
    expect(read('config/page').topBar, route).toBeDefined()
    for (const name of ['menu', 'pause']) {
      expect(read('screens/' + name).items, route).toContainEqual(expect.objectContaining({ does: 'settings' }))
      expect(read('screens/flow').screens[name].on.settings, route).toBe('settings')
    }
    for (const item of read('screens/hud').items)
      if (item.shows === 'stage.look') expect(item.choices, route).toContain('plain')
  }
})

const messages = (words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([name, word]) => [name, () => word]))

test('games share the shell names for the keyboard and arrow keys', async () => {
  const { createWords } = await import('../packages/shell/src/words/words.ts')
  const shell = JSON.parse(readFileSync(join(root, '../shell/messages/en.json'), 'utf8'))
  const modern = JSON.parse(readFileSync(join(root, 'modern/messages/en.json'), 'utf8'))
  expect(modern).not.toHaveProperty('deviceDesk')
  expect(modern).not.toHaveProperty('arrows')
  const custom = createWords(
    { shell: messages(shell), game: messages({ deviceDesk: 'Desktop', arrows: 'Cursor keys' }) },
    () => 'en',
  )
  expect(custom.word('deviceDesk')).toBe('Desktop')
  expect(custom.word('arrows')).toBe('Cursor keys')
  const { word } = createWords({ shell: messages(shell), game: messages(modern) }, () => 'en')
  expect(word('deviceDesk')).toBe('Keyboard and mouse')
  expect(word('arrows')).toBe('Arrows')
})
