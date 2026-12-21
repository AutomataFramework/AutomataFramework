import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../packages/examples-3d')
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name === 'node_modules') continue
  test(entry.name + ' uses the public game shell', () => {
    const folder = join(root, entry.name)
    const read = (path: string) => readFileSync(join(folder, path), 'utf8')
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
    for (const file of readdirSync(join(folder, 'src'), { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue
      const source = read(join('src', file))
      expect(source).not.toContain('shell/src/features/')
      expect(source).not.toMatch(/\bcreateElement\s*\(\s*['"](button|header|footer|nav)['"]/i)
    }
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
