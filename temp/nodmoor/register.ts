// Lists every content file and picture in public/automata.json, and keeps the ids that are there.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { firstUid } from '@automataframework/core'

const root = import.meta.dirname + '/public/'
const read = (path: string) => JSON.parse(readFileSync(root + path, 'utf8'))
const save = (path: string, value: unknown) => writeFileSync(root + path, JSON.stringify(value, null, 2) + '\n')
const manifest = read('automata.json')
const old = new Map([...manifest.content, ...manifest.assets].map((entry: { path: string }) => [entry.path, entry]))
manifest.content = ['config', 'content', 'screens'].flatMap((folder) =>
  readdirSync(root + folder)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const path = folder + '/' + name
      const file = read(path)
      const uid = firstUid(file.kind, file.id)
      if (file.uid !== uid) save(path, { format: file.format, id: file.id, ...file, uid })
      return { id: file.id, uid, kind: file.kind, path }
    }),
)
manifest.assets = ['pictures', 'sounds'].flatMap((folder) =>
  readdirSync(root + folder).map((name) => {
    const [id, kind, path] = [
      name.replace(/\.\w+$/, ''),
      folder === 'pictures' ? 'image' : 'sound',
      folder + '/' + name,
    ]
    return Object.assign(old.get(path) ?? {}, { id, uid: firstUid(kind, id), kind, path })
  }),
)
manifest.uid = firstUid('game', manifest.id)
save('automata.json', manifest)
