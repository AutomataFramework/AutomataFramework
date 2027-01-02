import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function exportGame(folder: string, id = 'sample') {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Invalid extension id.')
  const cwd = join(folder, 'sample-game')
  const directory = join(folder, 'node_modules/@automataframework/tools')
  const { bin } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
  const cli = (...args: string[]) =>
    execFileSync('node', [join(directory, bin.automata), ...args], { cwd, encoding: 'utf8', stdio: 'pipe' })
  const read = (path: string) => readFileSync(join(cwd, path), 'utf8')
  for (const file of ['extension.json', 'index.ts', 'marks.ts', 'figure.ts', 'palette.ts', 'tools.ts']) {
    cpSync(join(folder, file), join(cwd, 'extensions', id, file))
  }
  mkdirSync(join(cwd, 'public/assets/extensions', id), { recursive: true })
  writeFileSync(join(cwd, 'public/assets/extensions', id, 'sample.txt'), 'sample-stamp')
  writeFileSync(
    join(cwd, 'public/automata.json'),
    JSON.stringify({
      format: 1,
      id: 'sample-game',
      name: 'Sample',
      start: 'play',
      languages: ['en'],
      size: [128, 128],
      content: [],
      assets: [],
    }),
  )
  writeFileSync(join(cwd, 'index.html'), '<script type="module" src="./main.ts"></script>')
  writeFileSync(
    join(cwd, 'main.ts'),
    "import {extensions} from './extensions/index.ts'\ndocument.title=JSON.stringify(extensions.map(module=>module.offers))",
  )
  cli('check', '--write')
  const { files } = JSON.parse(cli('export', 'web')) as { files: { path: string }[] }
  return {
    index: read('extensions/index.ts'),
    built: [id + '-colours.json', id + '-atlas.png'].every((file) => existsSync(join(cwd, 'public', file))),
    paths: files.map((file) => file.path),
    code: files
      .filter((file) => file.path.endsWith('.js'))
      .map((file) => read('dist/web/' + file.path))
      .join('\n'),
  }
}
