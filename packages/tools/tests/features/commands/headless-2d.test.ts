import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { templateGame } from '../../lib/tools.ts'

test('plain Node imports, plays and replays the 2D starter without loading PixiJS or GPU code', () => {
  // Node cannot strip types inside node_modules, where the Bun fixture normally lives.
  const directory = mkdtempSync(join(tmpdir(), 'headless-2d-'))
  try {
    cpSync(templateGame(), directory, { recursive: true })
    const program = `
      import { registerHooks } from 'node:module'
      import { pathToFileURL } from 'node:url'
      const cwd = process.argv[1]
      const packages = new URL('../', import.meta.url)
      const entries = new Map([
        ['@automataframework/core', 'core/src/index.ts'],
        ['@automataframework/2d', '2d/src/index.ts'],
        ['@automataframework/art', 'art/src/index.ts'],
        ['@automataframework/art/pixels', 'art/src/pixels/index.ts'],
      ])
      const loaded = []
      registerHooks({
        resolve(name, context, next) {
          const file = entries.get(name)
          return next(file ? new URL(file, packages).href : name, context)
        },
        load(url, context, next) {
          loaded.push(url)
          return next(url, context)
        },
      })
      const { game } = await import(pathToFileURL(cwd + '/src/game.ts'))
      if (!game.modules.length) throw Error('No stage module')
      const { main } = await import('./src/commands/registry.ts')
      for (const args of [['play', '--ticks', '30'], ['record', '--inputs', '[[2, {}]]'], ['replay']]) {
        const code = await main(args, { cwd, env: {}, say: console.log })
        if (code) throw Error(args[0])
      }
      const graphics = loaded.filter(url => /[/](pixi[.]js|@pixi|gpu|webgpu|webgl2?)[/]/i.test(url))
      console.log(JSON.stringify(graphics))
    `
    const output = execFileSync('node', ['--input-type=module', '-e', program, directory], {
      cwd: new URL('../../../', import.meta.url),
      encoding: 'utf8',
    })
    expect(output).toContain('It is still going at tick 30.')
    expect(output).toContain('All 1 plays end the same as when they were kept.')
    expect(output.trim().split('\n').at(-1)).toBe('[]')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 20000)
