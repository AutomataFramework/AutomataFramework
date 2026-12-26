import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runWithin } from './run-within.ts'

const packages = [
  'core',
  'art',
  '2d',
  '3d',
  'base-figures',
  'world-builder',
  'rooms',
  'shell',
  'tools',
  'create-automata',
]

function pnpm(folder: string, ...args: string[]) {
  const script = process.env['npm_execpath']
  if (script?.includes('pnpm')) return runWithin(folder, 'node', [script, ...args])
  if (process.platform === 'win32') return runWithin(folder, 'cmd.exe', ['/d', '/c', 'pnpm', ...args])
  return runWithin(folder, 'pnpm', args)
}

export function starterFolder() {
  return mkdtempSync(join(tmpdir(), 'export-games-'))
}

export function installStarters(folder: string) {
  pnpm(
    process.cwd(),
    ...packages.flatMap((name) => ['--filter', './packages/' + name]),
    '-r',
    'pack',
    '--pack-destination',
    folder,
  )
  const tarballs = readdirSync(folder).filter((name) => name.endsWith('.tgz'))
  const versions = Object.fromEntries(
    tarballs.map((file) => [
      file.replace(/-\d+\.\d+\.\d+.*$/, '').replace(/^automataframework-/, '@automataframework/'),
      'file:./' + file,
    ]),
  )
  const { devDependencies } = JSON.parse(readFileSync('packages/create-automata/template/package.json', 'utf8'))
  writeFileSync(
    join(folder, 'package.json'),
    JSON.stringify({ private: true, dependencies: { ...versions, ...devDependencies }, pnpm: { overrides: versions } }),
  )
  pnpm(folder, 'install', '--prefer-offline', '--ignore-scripts')
}

export function packedGame(folder: string, dimension: string) {
  const game = join(folder, 'yard-' + dimension)
  const tools = join(folder, 'node_modules/@automataframework/tools/dist/bin.js')
  runWithin(folder, 'node', ['node_modules/create-automata/dist/bin.js', 'yard-' + dimension, '--' + dimension])
  if (dimension === '3d') {
    runWithin(game, 'node', ['figure.js'])
    runWithin(game, 'node', [tools, 'environment', 'build', 'room'])
  }
  const config = join(game, 'vite.config.ts')
  const source = readFileSync(config, 'utf8')
  const inspect = `{name:'inspect-game',generateBundle(_,chunks) {
    for (const chunk of Object.values(chunks)) {
      if (chunk.type !== 'chunk') continue
      for (const id of chunk.moduleIds) {
        if (id.replaceAll('\\\\','/').includes('/fflate/')) throw Error('fflate reached the game')
      }
    }
  }}`
  if (!source.includes('plugins: [')) throw Error('The starter Vite config changed.')
  writeFileSync(config, source.replace('plugins: [', 'plugins: [' + inspect + ','))
  return { game, tools }
}
