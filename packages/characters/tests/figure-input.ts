import { readFileSync } from 'node:fs'
import { automataBase } from '@automataframework/base-figures'
export const suppliedBytes = Object.fromEntries(
  ['SOURCE.md', ...automataBase.flatMap(({ template, asset }) => [template, asset.path])].map(
    (path) => [path, readFileSync(new URL('../../base-figures/' + path, import.meta.url))] as const,
  ),
)

const content = ['watchman', 'keeper'].map((id) => ({ id, kind: 'appearance3D', path: 'content/' + id + '.json' }))
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value))
export const projectBytes: Record<string, Uint8Array> = {
  'automata.json': encode({ name: 'Figures', content }),
}
for (const [index, { id, path }] of content.entries()) {
  const recipe = JSON.parse(readFileSync(new URL('./fixtures/author/' + id + '.json', import.meta.url), 'utf8'))
  projectBytes[path] = encode({ ...recipe, base: automataBase[index]!.id })
}

export const expected = {
  'keeper.glb': '9335490181ffcde27c4c8501aaa3bc6b6726d3f8d20a80726a21fc0d70af7196',
  'keeper.json': '18fe9289e6ae8ae5a9f8a7f6d54c7c0ef158a155811f8fa4f8ae84829f528909',
  'watchman.glb': 'e0250c64aabff5f2404fb451da91d70cef1567c1fb8c7fb6cc91b2ae32fa6639',
  'watchman.json': 'dafd4b712a1337dfbaf2730cb04076155f7daeafd7f1e9e392bdf0b25ee36d0a',
}
