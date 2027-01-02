import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { main, type Io } from '../src/bin.ts'

test('a local starter pins direct and transitive packages and cycles through additional looks', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'starter-'))
  const output: string[] = []
  const io: Io = {
    cwd,
    terminal: false,
    env: {},
    say: (line) => output.push(line),
    ask: async () => undefined,
    choose: async () => undefined,
  }
  const directory = join(cwd, 'packed files')
  const game = join(cwd, 'game')
  try {
    mkdirSync(directory)
    const packages: Record<string, string> = {}
    for (const name of ['core', '2d', '3d', 'base-figures', 'characters', 'world-builder', 'shell', 'tools', 'art']) {
      writeFileSync(join(directory, name + '.tgz'), name)
      packages['@automataframework/' + name] = createHash('sha256').update(name).digest('hex')
    }
    writeFileSync(join(directory, 'manifest.json'), JSON.stringify({ commit: 'a'.repeat(40), packages }))
    expect(await main(['--tarballs', 'packed files', 'game', '--3d'], io)).toBe(0)
    expect(output.join('\n')).toContain('pnpm install --offline')
    const settings = readFileSync(join(game, 'pnpm-workspace.yaml'), 'utf8')
    expect(settings).toContain('"file:../packed files/art.tgz"')
    expect(settings).not.toContain(cwd)
    const { dependencies } = JSON.parse(readFileSync(join(game, 'package.json'), 'utf8'))
    expect(dependencies['@automataframework/characters']).toBe(dependencies['@automataframework/core'])
    const modules = join(game, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    for (const name of ['core', '3d'])
      symlinkSync(join(import.meta.dirname, '../..', name), join(modules, name), 'junction')
    const { nextLook } = await import(pathToFileURL(join(game, 'src/look.ts')).href)
    const names = ['vintage', 'modern', 'ink']
    expect(nextLook(names, 'modern')).toBe('ink')
    expect(nextLook(names, 'ink')).toBe('vintage')
    expect(nextLook([], 'ink')).toBeUndefined()
    writeFileSync(join(directory, 'art.tgz'), 'changed')
    expect(await main(['other', '--3d', '--tarballs', 'packed files'], io)).toBe(1)
    expect(await main(['other', '--tarballs', '--3d'], io)).toBe(1)
    expect(existsSync(join(cwd, 'other'))).toBe(false)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
