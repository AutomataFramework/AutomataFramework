import { z } from 'zod'
import { compass } from '../src/entries/goals.ts'
import { catalog } from '../src/entries/catalog.ts'
import { expect, test } from 'bun:test'
import { globSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { references } from '../../../scripts/module-paths.ts'

const source = join(import.meta.dir, '../src')

test('UI modules share components only through ui-shared', () => {
  const violations: string[] = []
  for (const path of globSync('ui-*/**/*.{ts,js,svelte,css}', { cwd: source })) {
    const file = path.replaceAll('\\', '/')
    const [owner] = file.split('/')
    for (const { value } of references(file, readFileSync(join(source, file), 'utf8'))) {
      if (!value.startsWith('.')) continue
      const [target] = posix.join(posix.dirname(file), value).split('/')
      if (target?.startsWith('ui-') && target !== owner && target !== 'ui-shared')
        violations.push(file + ' imports ' + value)
    }
  }
  expect(violations).toEqual([])
})

test('extensions use the shell through its kit', () => {
  const root = join(source, '..')
  const files = globSync('**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts,svelte}', {
    cwd: root,
    exclude: ['node_modules/**', 'dist/**'],
  })
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8')
    for (const [, path] of text.matchAll(/\b(?:from|import|require)\s*(?:\(\s*)?['"`]([^'"`]+)['"`]/g)) {
      if (path?.startsWith('@automataframework/shell')) expect(path, file).toBe('@automataframework/shell/kit')
      expect(path, file).not.toMatch(/^(?:\.\.\/)+shell\//)
    }
  }
})

test('each catalog name has a typed entry and the shell is optional', () => {
  const metadata = JSON.parse(readFileSync(join(source, '../package.json'), 'utf8'))
  expect(metadata.sideEffects).toBe(false)
  expect(metadata.exports['.']).toBeUndefined()
  expect(metadata.peerDependencies['@automataframework/shell']).toBe('workspace:*')
  expect(metadata.peerDependenciesMeta['@automataframework/shell'].optional).toBe(true)
  const names = z
    .array(z.object({ name: z.string().regex(/^[a-z][a-z0-9-]*$/) }))
    .parse(catalog)
    .map((one) => one.name)
  expect(new Set(names).size).toBe(names.length)
  expect(metadata.exports['./compass']).toBeUndefined()
  expect(catalog.find((entry) => entry.name === 'compass')).toBe(compass)
  for (const name of [...names, 'catalog']) {
    const entry = name === 'compass' ? 'goals' : name
    expect(metadata.exports['./' + entry]).toEqual({
      types: `./dist/entries/${entry}.d.ts`,
      import: `./dist/entries/${entry}.js`,
    })
  }
})

test('C105 story entries stay outside the core API', () => {
  const index = readFileSync(join(source, '../../core/src/index.ts'), 'utf8')
  for (const name of [
    'journal',
    'tips',
    'difficulty',
    'findThing',
    'showTip',
    'difficultyOf',
    'setDifficulty',
    'registerJournalActions',
    'registerTipActions',
    'registerDifficultyActions',
  ]) {
    expect(index).not.toMatch(new RegExp('\\b' + name + '\\b'))
  }
  for (const [name, path] of Object.entries({
    journal: 'journal/entry',
    tips: 'journal/tips',
    difficulty: 'progression/entry',
  })) {
    expect(readFileSync(join(source, 'entries', name + '.ts'), 'utf8').trim()).toBe(`export * from '../${path}.ts'`)
  }
})
