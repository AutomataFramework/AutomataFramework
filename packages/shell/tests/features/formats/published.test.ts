import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { shellKinds } from '../../../src/kinds.ts'

test('published shell JSON schemas match the bytes before the screen split', () => {
  const digests: Record<string, string> = {}
  for (const [name, kind] of Object.entries(shellKinds)) {
    const schema = 'safeParse' in kind ? kind : kind.schema
    const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' })
    digests[name] = createHash('sha256').update(JSON.stringify(json)).digest('hex')
  }
  expect(digests).toEqual({
    screen: '8a7ab7c2791b518044e9d6ca488336928888cef6cef80a0f4558c00ddba97d1c',
    hud: '731ece1a614f3999984b23d2566ad93678e04ed0697488619d2b07a515e3f597',
    flow: '019ded089fb99b3523896ae43fd1ef438a3b6e631d01ef705f2239a15bfaaa6d',
    online: '73ed192bb3f3f4d197f8ab9b727828adcba42ce17528be3b3b5b028342eb833d',
    theme: '478315cd669646a2007e29131ed431d17bc28b843c2c7e40cbef034fb489327b',
    credits: 'fd55359be05fca1bda3d92d4742d98b7d6db2f5006c7b83d74ae4a66174a593c',
    page: 'f69387c3afc51820f596d8987b7a8f7fa9f30d1b4b98f54ce9b7781669f5bf06',
    select: '26fb8b943db4744b55a665138fd474c996bb3d661ba548b4765603adab1a15b7',
  })
})
