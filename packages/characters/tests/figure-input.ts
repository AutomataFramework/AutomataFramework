import { readFileSync } from 'node:fs'
import { automataBase } from '@automataframework/base-figures'
export const suppliedBytes = Object.fromEntries(
  ['SOURCE.md', ...automataBase.flatMap(({ template, asset }) => [template, asset.path])].map(
    (path) => [path, readFileSync(new URL('../../base-figures/' + path, import.meta.url))] as const,
  ),
)

const content = ['watchman', 'keeper'].map((id) => ({ id, kind: 'appearance3D', path: 'content/' + id + '.json' }))
export const projectBytes: Record<string, Uint8Array> = {
  'automata.json': new TextEncoder().encode(JSON.stringify({ name: 'Figures', content })),
}
for (const { id, path } of content) {
  projectBytes[path] = readFileSync(new URL('./fixtures/author/' + id + '.json', import.meta.url))
}

export const expected = {
  'keeper.glb': '001a8fd3c6ca1542afb7685d526883e2edc8aa18e5c696cb5fb014cdd464ccb6',
  'keeper.json': '18fe9289e6ae8ae5a9f8a7f6d54c7c0ef158a155811f8fa4f8ae84829f528909',
  'watchman.glb': 'ad703c81b91d52c4347e4d975c7261c617c1cc5a2485144e97247009a45d84f1',
  'watchman.json': 'dafd4b712a1337dfbaf2730cb04076155f7daeafd7f1e9e392bdf0b25ee36d0a',
}
