import { dirname } from 'node:path'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { automataBase } from '../../packages/base-figures/src/index.ts'
import { checkAssets } from '../../packages/world-builder/src/index.ts'
import { bakeDigest } from '../../packages/3d/src/bake.ts'
import { row } from '../../packages/world-builder/src/picture-classes/manifest.ts'
import { input } from '../../packages/world-builder/src/asset-intake/source.ts'

const game = /^(packages\/(?:sample-3d|examples-3d\/[^/]+))\/public\/(models|textures|sounds|light)\//
const base = 'packages/base-figures/'
const tables = 'packages/3d/tables/'
const metadata = new Set(['extras', 'generator', 'copyright'])

function stripped(path: string, data: Buffer) {
  try {
    if (path.endsWith('.glb')) {
      if (data.toString('ascii', 0, 4) !== 'glTF' || data.readUInt32LE(8) !== data.length) return false
      const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
      // The two base bakes require their format-1 stamp. The base gate reproduces them byte for byte.
      if (
        path.startsWith(base) &&
        path.endsWith('.splat.glb') &&
        json.asset.generator === 'automata bake' &&
        json.asset.extras?.automataBake?.format === 1
      ) {
        delete json.asset.generator
        delete json.asset.extras.automataBake
        if (!Object.keys(json.asset.extras).length) delete json.asset.extras
      }
      let clean = true
      JSON.stringify(json, (key, value) => {
        if (metadata.has(key)) clean = false
        return value
      })
      return clean
    }
    if (path.endsWith('.wav'))
      return (
        data.toString('ascii', 0, 4) === 'RIFF' &&
        data.readUInt32LE(4) + 8 === data.length &&
        data.toString('ascii', 8, 16) === 'WAVEfmt ' &&
        data.readUInt32LE(16) === 16 &&
        data.toString('ascii', 36, 40) === 'data' &&
        data.readUInt32LE(40) + 44 === data.length
      )
    if (data.toString('hex', 0, 8) !== '89504e470d0a1a0a') return false
    const chunks = []
    let offset = 8
    while (offset < data.length) {
      chunks.push(data.toString('latin1', offset + 4, offset + 8))
      offset += 12 + data.readUInt32BE(offset)
    }
    return offset === data.length && /^IHDR(PLTE)?(tRNS)?(IDAT)+IEND$/.test(chunks.join(''))
  } catch {
    return false
  }
}

export function soundBudgets(files: Map<string, number>) {
  const totals = new Map<string, { total: number; largest: string }>()
  for (const [path, bytes] of files) {
    const match = game.exec(path)
    if (!match || match[2] !== 'sounds' || !path.endsWith('.wav')) continue
    const root = match[1]!
    const entry = totals.get(root) ?? { total: 0, largest: path }
    entry.total += bytes
    if (bytes > files.get(entry.largest)!) entry.largest = path
    totals.set(root, entry)
  }
  return [...totals].flatMap(([root, { total, largest }]) =>
    total > (root === 'packages/sample-3d' ? 12 : 2) * 1000000
      ? ['Budget: ' + root + ' uses ' + total + ' bytes, largest ' + largest]
      : [],
  )
}

export function preparedProblems(paths: string[], read: (path: string) => Buffer) {
  const problems: string[] = []
  const tracked = new Set(paths)
  const sizes = new Map<string, number>()
  const roots = new Set<string>()
  const text = (path: string) => (tracked.has(path) ? read(path).toString() : '')
  const listed = new Map<string, string>()
  for (const path of paths) {
    const match = game.exec(path)
    if (!match || !/[/.]manifest\.json$/.test(path)) continue
    const root = match[1]!
    try {
      const manifest = JSON.parse(text(path))
      for (const output of manifest.outputs) {
        if (!/^[\w.-]+$/.test(output.path)) throw Error()
        const file = dirname(path) + '/' + output.path
        if (!tracked.has(file) || listed.has(file)) problems.push('Listed: ' + file)
        listed.set(file, output.sha256)
      }
      if (
        match[2] !== 'light' &&
        (!input.shape.clearance.safeParse(manifest.clearance).success ||
          !input.shape.origin.safeParse(manifest.origin).success ||
          !text(root + '/SOURCE.md')
            .split('\n')
            .includes(row(manifest)))
      )
        problems.push('Cleared: ' + path)
    } catch {
      problems.push('Listed: ' + path)
    }
  }
  for (const path of paths) {
    if (path.startsWith(tables)) {
      if (!/^[\w-]+\.bin$/.test(path.slice(tables.length))) problems.push('Prepared: ' + path)
      continue
    }
    if (path.startsWith(base + 'models/')) {
      const name = path.slice(base.length)
      const ledger = text(base + 'SOURCE.md')
      const data = read(path)
      if (
        !automataBase.some(({ asset, splat }) => asset.path === name || splat === name) ||
        !ledger.includes(`| ${name} | ${data.length} | ${bakeDigest(data)} |`)
      )
        problems.push('Listed: ' + path)
      if (!/\d{4}-\d\d-\d\d/.test(ledger) || !ledger.includes('commercial use') || !ledger.includes('generated'))
        problems.push('Cleared: ' + path)
      if (!stripped(path, data)) problems.push('Stripped: ' + path)
      continue
    }
    const match = game.exec(path)
    if (!match) continue
    if (match[2] === 'light') {
      if (path === match[0] + 'manifest.json') continue
      if (path !== match[0] + 'light.bin') problems.push('Prepared: ' + path)
    } else {
      roots.add(match[1]!)
      if (/[/.]manifest\.json$/.test(path)) continue
      if (!/\.(glb|png|wav)$/.test(path)) problems.push('Prepared: ' + path)
      else if (!stripped(path, read(path))) problems.push('Stripped: ' + path)
    }
    const data = read(path)
    if (listed.get(path) !== bakeDigest(data)) problems.push('Listed: ' + path)
    sizes.set(path, data.length)
  }
  // Check class limits against exactly the tracked files, never local intake or ignored outputs.
  for (const root of roots) {
    const cwd = mkdtempSync(join(tmpdir(), 'tracked-'))
    try {
      for (const path of paths)
        if (path === root + '/SOURCE.md' || game.exec(path)?.[1] === root) {
          const file = join(cwd, path.slice(root.length + 1))
          mkdirSync(dirname(file), { recursive: true })
          writeFileSync(file, read(path))
        }
      for (const problem of checkAssets(cwd, new Set()))
        problems.push('Budget or manifest: ' + root + '/' + problem.file + ' ' + problem.message)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  }
  return [...problems, ...soundBudgets(sizes)]
}
