import { expect, test } from 'bun:test'
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compactLook } from '../../../src/ui-v2/compact-look.ts'

test('the inline menu styles expand byte for byte and only the shell look is packed', async () => {
  const id = '/packages/shell/src/screens/styles/shell.css?inline'
  const css = ['layout', 'menu', 'menu-content']
    .map((name) => readFileSync(new URL('../../../src/ui-v2/' + name + '.css', import.meta.url), 'utf8'))
    .join('\n')
  const code = 'export default ' + JSON.stringify(css)
  const plugin = compactLook()
  const packed = plugin.transform(code, id)!
  expect(packed.length).toBeLessThan(code.length)
  using directory = mkdtempDisposableSync(join(tmpdir(), 'shell-look-'))
  const file = join(directory.path, 'look.mjs')
  writeFileSync(file, packed)
  const restored = await import(file)
  expect(restored.default).toBe(css)
  expect(plugin.transform(code, '/game/shell.css?inline')).toBeUndefined()
  expect(plugin.transform('export default "~1"', id)).toBeUndefined()
})
