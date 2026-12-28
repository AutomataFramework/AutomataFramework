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
  'keeper.glb': '39c0b164846f032df0f1902fccd096e67a260275fa49f15240463a6bdea92f94',
  'keeper.json': '18fe9289e6ae8ae5a9f8a7f6d54c7c0ef158a155811f8fa4f8ae84829f528909',
  'watchman.glb': 'aa1cfea3d49b567d5868247091764d39e5c92d0d31d8a3ba71f2b58cfdfa14e9',
  'watchman.json': 'dafd4b712a1337dfbaf2730cb04076155f7daeafd7f1e9e392bdf0b25ee36d0a',
}
