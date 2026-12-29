import { readFileSync } from 'node:fs'
import { test } from 'bun:test'
import { automataBase } from '../../../../base-figures/src/index.ts'
import { cameraMesh, checkBaseView } from '../../lib/camera-mesh.ts'

for (const { id, asset } of automataBase) {
  test(id + ' hides the raw head, closes the neck and sees both toes without near clipping', () => {
    const bytes = readFileSync(new URL('../../../../base-figures/' + asset.path, import.meta.url))
    checkBaseView(cameraMesh(id, bytes))
  })
}
