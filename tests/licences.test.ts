import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'

const packages = resolve(import.meta.dir, '../packages')
const manifest = (directory: string) =>
  JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as {
    private?: boolean
    license?: string
    name: string
    version: string
    dependencies?: Record<string, string>
    optionalDependencies?: Record<string, string>
    peerDependencies?: Record<string, string>
  }

function copied(directory: string): string[] {
  const problems: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'compiled'].includes(entry.name)) continue
    const file = join(directory, entry.name)
    if (entry.isDirectory()) {
      problems.push(...copied(file))
      continue
    }
    const notice = /^(?:licen[cs]e|copying|ofl)(?:[-.](?:md|txt|mit|gpl|apache|bsd|\d.*))?$/i.test(entry.name)
    if (!notice && !/\.(?:[mc]?[jt]sx?|svelte|css|rs|cpp|h|c|wasm|txt)$/i.test(entry.name)) continue
    const text = readFileSync(file, 'utf8')
    const path = relative(packages, file).replaceAll('\\', '/')
    if (path === 'shell/fonts/OFL.txt' && text.includes('SIL Open Font License, Version 1.1')) continue
    const spdx = [...text.matchAll(/SPDX-License-Identifier:\s*([^\r\n*]+)/gi)]
    if (
      (notice && !/MIT Licen[cs]e|Permission is hereby granted, free of charge/i.test(text)) ||
      spdx.some((match) => match[1]!.trim() !== 'MIT') ||
      /\b(?:A?GPL[- ]?[23]|GNU (?:Affero )?General Public License|imagequant[-/]\d|Apache License, Version)/i.test(text)
    )
      problems.push(path)
  }
  return problems
}

test('copied code keeps MIT notices and the shell fonts keep OFL 1.1', () => {
  expect(copied(packages)).toEqual([])
  expect(existsSync(join(packages, 'art/src/pixels/unfake/LICENSE'))).toBe(true)
  expect(existsSync(join(packages, 'shell/fonts/OFL.txt'))).toBe(true)
})

test('a planted GPL source fails even without a separate licence file', () => {
  const directory = mkdtempSync(join(tmpdir(), 'licence-'))
  try {
    writeFileSync(join(directory, 'example.js'), '// SPDX-License-Identifier: GPL-3.0-or-later')
    expect(copied(directory)).toHaveLength(1)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('packages are MIT and their installed runtime dependencies declare a licence without GPL or AGPL', () => {
  const seen = new Set<string>()
  function visit(directory: string) {
    const real = realpathSync(directory)
    if (seen.has(real)) return
    seen.add(real)
    const dependency = manifest(real)
    const notice = readdirSync(real).find((name) => /^licen[cs]e(?:\.txt|\.md)?$/i.test(name))
    const licence = dependency.license ?? (notice ? readFileSync(join(real, notice), 'utf8').trim() : undefined)
    expect(licence, dependency.name).toBeTruthy()
    expect(licence!, dependency.name).not.toMatch(/\b(?:A?GPL|GNU (?:Affero )?General Public License|UNLICENSED)/i)
    for (const name of Object.keys({
      ...dependency.dependencies,
      ...dependency.optionalDependencies,
      ...dependency.peerDependencies,
    })) {
      let root = real
      while (!existsSync(join(root, 'node_modules', name, 'package.json')) && dirname(root) !== root)
        root = dirname(root)
      if (root !== dirname(root)) visit(join(root, 'node_modules', name))
      else if (dependency.dependencies?.[name] && !dependency.optionalDependencies?.[name])
        throw Error('Missing runtime package ' + name)
    }
  }
  for (const entry of readdirSync(packages)) {
    const directory = join(packages, entry)
    if (!existsSync(join(directory, 'package.json'))) continue
    const own = manifest(directory)
    if (!own.private || own.license) expect(own.license, own.name).toBe('MIT')
    if (!own.private) visit(directory)
  }
})

test('notices name the installed version of each direct external dependency of public packages', () => {
  const notices = readFileSync(join(packages, '../THIRD_PARTY_NOTICES.md'), 'utf8')
  const versions = new Map(
    Array.from(notices.matchAll(/^\| \[`([^`]+)`\]\([^)]+\) \| ([^ ]+) \|/gm), (match) => [match[1], match[2]]),
  )
  for (const entry of readdirSync(packages)) {
    const directory = join(packages, entry)
    if (!existsSync(join(directory, 'package.json'))) continue
    const own = manifest(directory)
    if (own.private) continue
    for (const name of Object.keys(own.dependencies ?? {})) {
      if (!name.startsWith('@automataframework/'))
        expect(versions.get(name), name).toBe(manifest(join(directory, 'node_modules', name)).version)
    }
  }
})
