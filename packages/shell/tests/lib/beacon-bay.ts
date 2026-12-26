import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changeFile } from './change-file.ts'

const example = join(import.meta.dirname, '../../../../examples/beacon-bay')
export function addBay(root: string, page = root) {
  const index = join(page, 'index.html')
  writeFileSync(
    index,
    readFileSync(index, 'utf8').replace('</head>', '<link rel="stylesheet" href="./bay/bay.css"></head>'),
  )
  cpSync(example, join(root, 'bay'), { recursive: true })
  cpSync(join(example, 'menu.json'), join(root, 'screens/menu.json'))
  changeFile(root, 'automata.json', (file) => {
    const pictures = readdirSync(example).filter((name) => name.endsWith('.png'))
    return {
      ...file,
      content: [...(file['content'] as object[]), { kind: 'theme', id: 'theme', path: 'bay/theme.json' }],
      assets: [
        ...(file['assets'] as object[]),
        ...pictures.map((name) => ({ kind: 'image', id: name.slice(0, -4), path: 'bay/' + name })),
      ],
    }
  })
}
