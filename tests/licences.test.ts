import { expect, test } from 'bun:test'
import { hash } from 'node:crypto'
import { glbPictures } from '../packages/art/src/lib/glb.ts'
import { glb } from '../packages/3d/tests/lib/glb.ts'
import {
  mkdirSync,
  mkdtempDisposableSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
  rmSync,
} from 'node:fs'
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

const clipLicences = new Map([
  ['CC0-1.0', /CC0 1\.0 Universal/],
  ['CC-BY-4.0', /Creative Commons Attribution 4\.0 International/],
  ['MIT', /Permission is hereby granted, free of charge/],
])

type ClipRow = {
  path: string
  bytes: number
  sha256: string
  dataset: string
  licence: string
  licenceUrl: string
  source: string
  changes: string
  verified: string
}

const cells = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim().replace(/^`(.*)`$/, '$1'))

const tableRow = (values: unknown[]) => '| ' + values.join(' | ') + ' |\n'

function ledger(text: string): ClipRow[] {
  const lines = text.split(/\r?\n/).filter((line) => line.startsWith('|'))
  const columns = cells(lines[0] ?? '')
  return lines.slice(2).map((line) => {
    const values = cells(line)
    const field = (name: string) => values[columns.indexOf(name)] ?? ''
    return {
      path: field('path'),
      bytes: Number(field('bytes')),
      sha256: field('sha256'),
      dataset: field('dataset'),
      licence: field('licence'),
      licenceUrl: field('licenceUrl'),
      source: field('source'),
      changes: field('changes'),
      verified: field('verified'),
    }
  })
}

function checkClip(folder: string, row: ClipRow, notices: string) {
  const { path, licence, changes, dataset, verified } = row
  const bytes = readFileSync(join(folder, path))
  const requireField = (valid: boolean, name: string) => {
    if (!valid) throw Error(path + ': ' + name)
  }
  requireField(bytes.length === row.bytes, 'bytes')
  requireField(hash('sha256', bytes) === row.sha256, 'sha256')
  const pattern = clipLicences.get(licence)
  if (!pattern) throw Error(path + ': licence ' + licence)
  requireField(pattern.test(readFileSync(join(folder, 'LICENSES', licence + '.txt'), 'utf8')), 'licence text')
  requireField(
    /^\d{4}-\d{2}-\d{2}$/.test(verified) &&
      Number.isFinite(Date.parse(verified)) &&
      new Date(verified).toISOString().startsWith(verified),
    'verified',
  )
  for (const key of ['source', 'licenceUrl'] as const)
    requireField(URL.canParse(row[key]) && new URL(row[key]).protocol === 'https:', key)
  requireField(!!changes, 'changes')
  const { model } = glbPictures(bytes)
  const { asset } = model as { asset?: { extras?: { automataClip?: Partial<ClipRow> } } }
  const clip = asset?.extras?.automataClip
  for (const key of ['licence', 'licenceUrl', 'changes', 'dataset'] as const)
    requireField(clip?.[key] === row[key], 'automataClip.' + key)
  requireField(!!dataset && readFileSync(join(folder, 'NOTICE.md'), 'utf8').includes(dataset), 'NOTICE.md')
  requireField(
    notices.split(/\r?\n/).some((line) => /^#{2,6} /.test(line) && line.replace(/^#+ /, '').trim() === dataset),
    'THIRD_PARTY_NOTICES.md',
  )
}

function checkClips(root: string) {
  for (const name of readdirSync(root)) {
    const folder = join(root, name, 'clips')
    if (!existsSync(folder)) continue
    const paths = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => {
        const path = relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/')
        const allowed = path.startsWith('LICENSES/')
          ? /^LICENSES\/[^/]+\.txt$/.test(path)
          : /\.(glb|md|json)$/.test(path)
        if (!allowed || !entry.isFile()) throw Error('Unexpected clip file: ' + path)
        return path
      })
    const models = paths.filter((path) => path.endsWith('.glb'))
    if (!models.length && !paths.includes('SOURCE.md')) continue
    const rows = ledger(readFileSync(join(folder, 'SOURCE.md'), 'utf8'))
    if (rows.length !== models.length || !models.every((path) => rows.some((row) => row.path === path)))
      throw Error('SOURCE.md needs one row for each clip.')
    const notices = readFileSync(join(root, '../THIRD_PARTY_NOTICES.md'), 'utf8')
    for (const row of rows) checkClip(folder, row, notices)
  }
}

test('every shipped clip has one verified source, its licence text and both notices', () => {
  checkClips(packages)
})

test('the clip ledger accepts an empty repository and rejects each planted fault', () => {
  using temporary = mkdtempDisposableSync(join(tmpdir(), 'clip-licences-'))
  const root = join(temporary.path, 'packages')
  const folder = join(root, 'studio/clips')
  mkdirSync(join(folder, 'LICENSES'), { recursive: true })
  checkClips(root)
  const clip = {
    dataset: 'Steps',
    licence: 'CC-BY-4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    changes: 'Cut one stride.',
  }
  const bytes = glb({ source: { asset: { version: '2.0', extras: { automataClip: clip } } }, binary: Buffer.alloc(4) })
  const row: ClipRow = {
    path: 'walk.glb',
    bytes: bytes.length,
    sha256: hash('sha256', bytes),
    ...clip,
    source: 'https://example.org/steps',
    verified: '2026-12-27',
  }
  writeFileSync(join(folder, row.path), bytes)
  writeFileSync(join(folder, 'NOTICE.md'), clip.dataset)
  writeFileSync(join(temporary.path, 'THIRD_PARTY_NOTICES.md'), '## Clip data\n### Steps\n')
  const licence = 'Creative Commons Attribution 4.0 International'
  writeFileSync(join(folder, 'LICENSES/CC-BY-4.0.txt'), licence)
  const save = (changes: Partial<ClipRow>, count = 1) => {
    writeFileSync(
      join(folder, 'SOURCE.md'),
      tableRow(Object.keys(row)) +
        tableRow(Object.keys(row).map(() => '---')) +
        tableRow(Object.values({ ...row, ...changes })).repeat(count),
    )
  }
  save({})
  checkClips(root)
  expect(copied(root)).toEqual([])
  for (const [key, value] of Object.entries({
    licence: 'CC-BY-NC-4.0',
    changes: '',
    licenceUrl: '',
    sha256: '0'.repeat(64),
    bytes: bytes.length + 1,
    verified: '2026-02-30',
    source: 'http://example.org',
    dataset: 'Other',
  })) {
    save({ [key]: value })
    expect(() => checkClips(root)).toThrow(key)
  }
  for (const key of ['licenceUrl', 'changes'] as const) {
    save({ [key]: row[key] + 'x' })
    expect(() => checkClips(root)).toThrow('automataClip.' + key)
  }
  for (const count of [0, 2]) {
    save({}, count)
    expect(() => checkClips(root)).toThrow('SOURCE.md')
  }
  save({})
  for (const [file, original] of [
    ['LICENSES/CC-BY-4.0.txt', licence],
    ['NOTICE.md', clip.dataset],
    ['../../../THIRD_PARTY_NOTICES.md', '## Clip data\n### Steps\n'],
  ] as const) {
    writeFileSync(join(folder, file), 'Other')
    expect(() => checkClips(root)).toThrow(file.endsWith('.txt') ? 'licence text' : file.split('/').pop()!)
    writeFileSync(join(folder, file), original)
  }
  writeFileSync(join(folder, 'hidden.ts'), '')
  expect(() => checkClips(root)).toThrow('hidden.ts')
  writeFileSync(join(root, 'studio/CC-BY-4.0.txt'), licence)
  expect(copied(root)).toEqual(['studio/CC-BY-4.0.txt'])
})

function copied(directory: string, root = directory): string[] {
  const problems: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'compiled'].includes(entry.name)) continue
    const file = join(directory, entry.name)
    const path = relative(root, file).replaceAll('\\', '/')
    if (entry.isDirectory()) {
      if (/^[^/]+\/clips\/LICENSES$/.test(path)) continue
      problems.push(...copied(file, root))
      continue
    }
    const notice = /^(?:licen[cs]e|copying|ofl)(?:[-.](?:md|txt|mit|gpl|apache|bsd|\d.*))?$/i.test(entry.name)
    if (!notice && !/\.(?:[mc]?[jt]sx?|svelte|css|rs|cpp|h|c|wasm|txt)$/i.test(entry.name)) continue
    const text = readFileSync(file, 'utf8')
    if (path === 'shell/fonts/OFL.txt' && text.includes('SIL Open Font License, Version 1.1')) continue
    const spdx = [...text.matchAll(/SPDX-License-Identifier:\s*([^\r\n*]+)/gi)]
    if (
      /^CC-(?:BY|BY-NC)-4\.0\.txt$|^CC0-1\.0\.txt$/i.test(entry.name) ||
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
  expect(existsSync(join(packages, 'art/src/vendor/unfake/LICENSE'))).toBe(true)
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

test('cloth and all four springbone type packages share the recorded MIT licence', () => {
  const folder = realpathSync(join(packages, 'cloth/node_modules/@pixiv/three-vrm-springbone'))
  const types = Object.keys(manifest(folder).dependencies!)
  expect(types).toHaveLength(4)
  const notices = readFileSync(join(packages, '../THIRD_PARTY_NOTICES.md'), 'utf8')
  for (const path of [folder, ...types.map((name) => join(folder, '../..', name))]) {
    const { name, version } = manifest(path)
    expect(version).toBe('3.7.0')
    expect(notices).toContain('[`' + name + '`](https://github.com/pixiv/three-vrm) | 3.7.0 | MIT')
    expect(notices).toContain(readFileSync(join(path, 'LICENSE'), 'utf8').trim())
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
