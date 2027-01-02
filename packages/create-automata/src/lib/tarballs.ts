import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export type BridgeManifest = { commit: string; packages: Record<string, string> }

export function tarballs(directory: string) {
  const manifest: BridgeManifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'))
  if (
    !/^[a-f0-9]{40}$/.test(manifest?.commit) ||
    !manifest.packages ||
    typeof manifest.packages !== 'object' ||
    Array.isArray(manifest.packages) ||
    Object.keys(manifest.packages).length === 0
  )
    throw Error('Expected a bridge manifest.')
  const files = new Map<string, string>()
  for (const [name, digest] of Object.entries(manifest.packages)) {
    if (!/^@automataframework\/[a-z0-9-]+$/.test(name)) throw Error('Invalid bridge package.')
    const file = join(directory, name.split('/')[1] + '.tgz')
    if (createHash('sha256').update(readFileSync(file)).digest('hex') !== digest)
      throw Error('A framework tarball does not match its digest.')
    files.set(name, file)
  }
  return { commit: manifest.commit, files }
}

export function workspace(folder: string, directory: string, template: string) {
  const { files } = tarballs(directory)
  const { dependencies } = JSON.parse(readFileSync(join(template, 'package.json'), 'utf8'))
  for (const name of Object.keys(dependencies))
    if (name.startsWith('@automataframework/') && !files.has(name)) throw Error('Missing a framework tarball.')
  const lines = ["packages: ['.']", 'overrides:']
  for (const [name, file] of files) {
    const path = relative(folder, file).split(sep).join('/')
    lines.push("  '" + name + "': " + JSON.stringify('file:' + path))
  }
  return lines.join('\n') + '\n'
}
