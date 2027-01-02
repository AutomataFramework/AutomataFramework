import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { BridgeManifest } from '../packages/create-automata/src/lib/tarballs.ts'
import { pack, publishable, tarballProblems } from './publish-preview.ts'

const root = realpathSync(resolve(import.meta.dirname, '..'))

export function declarationPaths(listing: string) {
  return listing.split(/\r?\n/).filter((path) => path.endsWith('.d.ts'))
}

export function checkDeclarations(archive: string) {
  const listing = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
  const paths = declarationPaths(listing)
  if (!paths.length) throw Error('No declarations in the package.')
  const text = execFileSync('tar', ['-xzOf', archive, ...paths], { maxBuffer: 64 * 1024 * 1024 })
  if (text.includes('three/webgpu')) throw Error('Unexpected GPU entry in packed declarations.')
}

function prepare(archive: string, files: string[], directory: string) {
  const scratch = mkdtempSync(join(directory, 'declarations-'))
  try {
    execFileSync('tar', ['-xzf', archive, '-C', scratch])
    let changed = false
    for (const file of files) {
      if (!file.endsWith('.d.ts')) continue
      const path = join(scratch, file)
      const text = readFileSync(path, 'utf8')
      // The pinned type package re-exports this exact module. Keep runtime imports intact.
      const types = text.replace(/(['"])three\/webgpu\1/g, '$1three/src/Three.WebGPU.js$1')
      if (types === text) continue
      writeFileSync(path, types)
      changed = true
    }
    if (changed) execFileSync('tar', ['-czf', archive, '-C', scratch, 'package'])
    checkDeclarations(archive)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function outputDirectory(output: string) {
  const target = resolve(output)
  let ancestor = target
  while (!existsSync(ancestor)) {
    const parent = dirname(ancestor)
    if (parent === ancestor) throw Error('Cannot resolve the output folder.')
    ancestor = parent
  }
  const directory = resolve(realpathSync(ancestor), relative(ancestor, target))
  const path = relative(root, directory)
  if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
    throw Error('Choose an empty folder outside the repository.')
  mkdirSync(directory, { recursive: true })
  if (readdirSync(directory).length) throw Error('Choose an empty folder outside the repository.')
  return directory
}

export function bridgePack(output: string) {
  const directory = outputDirectory(output)
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  const manifest: BridgeManifest = { commit, packages: {} }
  const sums = []
  for (const {
    dir,
    manifest: { name },
  } of publishable(root)) {
    if (!name.startsWith('@automataframework/')) continue
    const packed = pack(dir, directory)
    const problems = tarballProblems(packed.manifest, packed.files)
    if (problems.length) throw Error(problems.join('\n'))
    const file = name.split('/')[1] + '.tgz'
    const archive = join(directory, file)
    renameSync(packed.tarball, archive)
    prepare(archive, packed.files, directory)
    const digest = createHash('sha256').update(readFileSync(archive)).digest('hex')
    manifest.packages[name] = digest
    sums.push(digest + '  ' + file)
  }
  writeFileSync(join(directory, 'tarballs.sha256'), sums.join('\n') + '\n')
  writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  return manifest
}

if (import.meta.main) {
  if (process.argv.length !== 3) throw Error('Usage: bridge-pack.ts <output-folder>')
  const manifest = bridgePack(process.argv[2]!)
  console.log('Packed', Object.keys(manifest.packages).length, 'packages at', manifest.commit)
}
