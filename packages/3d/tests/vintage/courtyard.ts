import type { BrowserContext } from '@playwright/test'
import { join } from 'node:path'
import { bundle } from '../../../../tests/lib/bundle.ts'
import example from '../../../../docs/examples/sectors3D.json' with { type: 'json' }
import {
  buildSurfaces3D,
  packAnatomy3D,
  buildWorld3D,
  compileSectors3D,
  bakeLight3D,
  type SectorsPlan3D,
} from '../../../build-3d/src/index.ts'
export async function courtyard(context: BrowserContext) {
  const plan = structuredClone(example) as SectorsPlan3D
  plan.sectors[0]!.surfaces.floor.material = 'cobble'
  const result = compileSectors3D(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  const { shell, owners } = buildSurfaces3D(result.value)
  result.value.decals.push({ id: 'dock', picture: 'waymark', on: 'wall:yard-0', at2D: [0.91, 1.45], size2D: [1, 0.5] })
  const { anatomy } = packAnatomy3D(result.value, { waymark: 'sign' })
  const light = bakeLight3D({ shell, world: buildWorld3D(result.value) }, { samples: 16 })
  const script = await bundle(join(import.meta.dirname, 'browser.ts'))
  async function open(kind: string) {
    const page = await context.newPage()
    await page.route('http://localhost/**', (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
      if (path === '/anatomy.glb') return route.fulfill({ body: Buffer.from(anatomy) })
      if (path === '/shell.glb' || path === '/light.bin')
        return route.fulfill({ body: Buffer.from(path === '/shell.glb' ? shell : light) })
      return route.fulfill({ path: join(import.meta.dirname, '../../../base-3d', path) })
    })
    await page.goto('http://localhost/')
    if (kind === 'webgl2') await page.evaluate(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    await page.addScriptTag({ type: 'module', content: script })
    await page.waitForFunction(() => !!window.renderVintage)
    return page
  }
  return { open, owners }
}
