import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkPreviewSizes } from '../../scripts/preview.ts'

test('the preview accepts 25 MiB and reports every larger file before upload', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'preview-size-'))
  mkdirSync(join(folder.path, 'nested'))
  function file(name: string, bytes: number) {
    const path = join(folder.path, name)
    writeFileSync(path, '')
    truncateSync(path, bytes)
  }
  file('index.html', 100)
  file('nested/limit.bin', 26214400)
  expect(() => checkPreviewSizes(folder.path)).not.toThrow()
  file('big.bin', 26214401)
  file('nested/huge.bin', 30000000)
  expect(() => checkPreviewSizes(folder.path)).toThrow(
    /25 MiB[\s\S]*big.bin.*26214401 bytes[\s\S]*nested\/huge.bin.*30000000 bytes/,
  )
})
