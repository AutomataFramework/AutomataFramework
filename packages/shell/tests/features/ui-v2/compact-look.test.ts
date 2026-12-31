import { expect, test } from 'bun:test'
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compactLook, repeated } from '../../../src/ui-v2/compact-look.ts'

const id = '/packages/shell/src/screens/styles/shell.css?inline'

test('the inline menu styles expand byte for byte and only the shell look is packed', async () => {
  const css = ['layout', 'menu', 'menu-content']
    .map((name) => readFileSync(new URL('../../../src/ui-v2/' + name + '.css', import.meta.url), 'utf8'))
    .join('\n')
  const code = 'export default ' + JSON.stringify(css)
  const plugin = compactLook()
  const packed = plugin.transform(code, id)!
  expect(plugin.transform(code, 'C:' + id.replaceAll('/', '\\'))).toBe(packed)
  expect(packed.length).toBeLessThan(code.length)
  using directory = mkdtempDisposableSync(join(tmpdir(), 'shell-look-'))
  const file = join(directory.path, 'look.mjs')
  writeFileSync(file, packed)
  const restored = await import(file)
  expect(restored.default).toBe(css)
  expect(plugin.transform(code, '/game/shell.css?inline')).toBeUndefined()
  expect(plugin.transform('export default "~1"', id)).toBeUndefined()
})

test('each repeated fragment fits in one decimal digit', () => {
  expect(repeated.length).toBeLessThanOrEqual(10)
})

test('only a single JSON string export is packed', () => {
  const plugin = compactLook()
  expect(plugin.transform('export default "width:1px";', id)).toBeDefined()
  expect(plugin.transform('export default "css" // "comment"', id)).toBeUndefined()
  expect(plugin.transform('export default "css" + "more"', id)).toBeUndefined()
  expect(plugin.transform('export default "bad\\x20escape"', id)).toBeUndefined()
  expect(plugin.transform('export default ["css"]', id)).toBeUndefined()
})
