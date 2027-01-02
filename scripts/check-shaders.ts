import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import type { Plugin } from 'rolldown'
import type * as Library from '../packages/core/tests/features/render/library-page.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import { shaderApis } from './shaders/apis.ts'
import type * as Modules from './shaders/modules.ts'
import { loadShaders, openShaderPage } from './shaders/page.ts'

const apis = shaderApis(process.argv.slice(2))
const entry = 'scripts/shaders/modules.ts'
/** Builds every TSL module on the selected backends, through the manager that a game builds with. */
async function buildModules(page: Page, plugins: Plugin[] = []) {
  const module = await loadShaders<typeof Modules>(page, entry, plugins)
  return {
    webgpu: () => module.evaluate(({ buildModules: build }) => build('webgpu')),
    webgl2: () => module.evaluate(({ buildModules: build }) => build('webgl2')),
  }
}
/** The exports of the packages that are whole programs. */
function programsInSource() {
  const names: string[] = []
  for (const folder of [
    'packages/2d/src/light/shaders',
    'packages/core/src/render/filters',
    'packages/core/src/render/shaders',
    'packages/3d/src/shaders',
    'packages/3d/src/lens/motion',
    'packages/3d/src/shafts',
  ])
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue
      for (const [, name] of readFileSync(join(folder, file), 'utf8').matchAll(/export const (\w+): ShaderSource\b/g))
        names.push(name!)
    }
  return names.toSorted()
}
/** Breaks one shared function, without editing the checkout. */
const planted: Plugin = {
  name: 'planted-error',
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/shaders/shared/light.ts')) return
    const broken = code.replace('float(0.45)', "expression('missingValue', 'float')")
    assert.notEqual(broken, code, 'The planted error found no place')
    return "import { expression } from 'three/tsl'\n" + broken
  },
}

async function checkModules(page: Page) {
  const good = await buildModules(page)
  for (const api of apis) {
    // oxlint-disable-next-line no-await-in-loop -- one GPU device at a time
    const { names, lines, gpu } = await good[api]()
    assert.deepEqual(names.toSorted(), programsInSource(), 'Add each TSL program to ' + entry)
    console.log(`Built ${lines.length} programs of ${names.length} TSL modules on ${api}, ${gpu}`)
  }
  const bad = await buildModules(page, [planted])
  for (const api of apis)
    // oxlint-disable-next-line no-await-in-loop
    await assert.rejects(bad[api](), {
      message: new RegExp(`The shader "plain scene" did not build on ${api}\\. Choice: none\\..*missingValue`, 's'),
    })
  console.log(`A broken TSL module failed on ${apis.length === 2 ? 'both backends' : apis[0]} and named itself`)
}

/** The library draws the pictures that the framework expects of it, on this machine and this browser. */
async function checkLibrary(page: Page) {
  const file = 'packages/core/tests/features/render/library-page.ts'
  const module = await loadShaders<typeof Library>(page, file)
  for (const api of apis) {
    // oxlint-disable-next-line no-await-in-loop -- one GPU device at a time
    const { backend, device, results, problems } = await module.evaluate(
      (checks, legacy) => checks.checkLibrary(legacy),
      api === 'webgl2',
    )
    assert.equal(backend, api)
    console.log(`Library pictures on ${backend}, ${device}: ${JSON.stringify(results)}`)
    assert.deepEqual(problems, [])
    for (const [name, counts] of Object.entries(results))
      for (const [part, count] of Object.entries(counts))
        if (!part.endsWith('at an edge')) assert.equal(count, 0, `${name}, ${part}`)
  }
}

const browser = await chromium.launch(chromium3DLaunchOptions())
try {
  const page = await browser.newPage()
  // The second net: a line that nobody tied to a program fails the check too.
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await openShaderPage(page)
  await checkModules(page)
  await checkLibrary(page)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  await browser.close()
}
