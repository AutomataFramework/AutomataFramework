import { expect, test } from 'bun:test'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { liveGameAliases } from '../../lib/live-game.ts'
import { buildGameAliases } from '../../lib/test-game.ts'

function liveImports() {
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  const files = new Set([resolve(import.meta.dirname, '../../../src/live.ts')])
  const imports = new Set<string>()
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const scripts = file.endsWith('.svelte')
      ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n')
      : source
    for (const { path } of scanner.scanImports(scripts)) {
      if (path.startsWith('.')) files.add(resolve(dirname(file), path))
      if (path.startsWith('@automataframework/')) imports.add(path)
    }
  }
  return imports
}

for (const [name, aliases] of Object.entries({ devGame: liveGameAliases, buildGame: buildGameAliases })) {
  test(`${name} resolves every framework import of shell/live from source before packages are built`, () => {
    for (const path of liveImports()) {
      const alias = aliases.find(({ find }) =>
        typeof find === 'string' ? path === find || path.startsWith(find + '/') : find.test(path),
      )
      expect(alias, path).toBeDefined()
      const target = path.replace(alias!.find, alias!.replacement)
      expect(target, path).toMatch(/[/\\]src[/\\]/)
      expect(existsSync(target) || existsSync(target + '.ts'), target).toBe(true)
    }
  })
}
