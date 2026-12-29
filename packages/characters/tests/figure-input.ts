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
  'keeper.glb': '714ae56a9032083839abbf92d80fda0fad276c82d7141cc8bc825b8bce45d030',
  'keeper.json': '18fe9289e6ae8ae5a9f8a7f6d54c7c0ef158a155811f8fa4f8ae84829f528909',
  'watchman.glb': 'ad3eb1c45b348b68c746338b0f242a6308fa008e720f294f6e81a44f58b80754',
  'watchman.json': 'dafd4b712a1337dfbaf2730cb04076155f7daeafd7f1e9e392bdf0b25ee36d0a',
}
