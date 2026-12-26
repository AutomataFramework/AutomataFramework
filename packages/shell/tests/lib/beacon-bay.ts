import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalFiles } from '@automataframework/core'
import { formatKinds } from '../../src/formats/screen-schemas.ts'

const example = join(import.meta.dirname, '../../../../examples/beacon-bay')
export function addBay(root: string, page = root) {
  const index = join(page, 'index.html')
  writeFileSync(
    index,
    readFileSync(index, 'utf8').replace('</head>', '<link rel="stylesheet" href="./bay/bay.css"></head>'),
  )
  cpSync(example, join(root, 'bay'), { recursive: true, filter: (path) => !path.endsWith('menu.json') })
  cpSync(join(example, 'menu.json'), join(root, 'screens/menu.json'))
  const manifest = join(root, 'automata.json')
  const file = JSON.parse(readFileSync(manifest, 'utf8'))
  file.content.push({ id: 'theme', kind: 'theme', path: 'bay/theme.json' })
  for (const name of readdirSync(example))
    if (name.endsWith('.png')) file.assets.push({ id: name.slice(0, -4), kind: 'image', path: 'bay/' + name })
  const files = canonicalFiles(
    { 'automata.json': JSON.stringify(file), 'bay/theme.json': readFileSync(join(root, 'bay/theme.json'), 'utf8') },
    formatKinds,
  )
  for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text)
}
