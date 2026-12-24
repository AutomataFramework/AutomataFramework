import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import type { Plugin } from 'rolldown'
import type * as Library from '../packages/core/tests/features/render/library-page.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import type * as Compile from './shaders/compile.ts'
import type * as Modules from './shaders/modules.ts'
import { shaderSources } from './shaders/locations.ts'
import { loadShaders, openShaderPage } from './shaders/page.ts'

async function compile(page: Page, plant?: { file: string; token: string }) {
  const { plugin, locate, unmark } = shaderSources(plant)
  async function run(trace: boolean) {
    const module = await loadShaders<typeof Compile>(page, 'scripts/shaders/compile.ts', [plugin(trace)])
    return module.evaluate(({ check }, marked) => check(marked), trace)
  }

  const { links, pipelines, failures, sources } = await run(false)
  if (failures.length) {
    const marked = await run(true)
    for (const [index, source] of sources.entries())
      assert.equal(unmark(marked.sources[index]!), source, 'Trace changed shader ' + index)
    const diagnostics = new Set<string>()
    for (const { language, index, line, column, message } of failures) {
      const source = sources[index]!
      const token = /'([^']+)'/.exec(message)?.[1] ?? ''
      const position = column ?? (source.split('\n')[line - 1]?.indexOf(token) ?? 0) + 1
      const location = locate(marked.sources[index]!, line, position)
      diagnostics.add(`${location ?? 'program ' + index + ':' + line} ${language} ${message}`)
    }
    throw Error([...diagnostics].join('\n'))
  }
  console.log(`Compiled ${pipelines} WebGPU pipelines and linked ${links} WebGL2 programs`)
}

const entry = 'scripts/shaders/modules.ts'
/** Builds every TSL module on both backends, through the manager that a game builds with. */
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
  for (const folder of ['packages/core/src/render/shaders', 'packages/2d/src/shaders', 'packages/3d/src/shaders'])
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
  for (const api of ['webgpu', 'webgl2'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one GPU device at a time
    const { names, lines, gpu } = await good[api]()
    assert.deepEqual(names.toSorted(), programsInSource(), 'Add each TSL program to ' + entry)
    console.log(`Built ${lines.length} programs of ${names.length} TSL modules on ${api}, ${gpu}`)
  }
  const bad = await buildModules(page, [planted])
  for (const api of ['webgpu', 'webgl2'] as const)
    // oxlint-disable-next-line no-await-in-loop
    await assert.rejects(bad[api](), {
      message: new RegExp(`The shader "plain scene" did not build on ${api}\\. Choice: none\\..*missingValue`, 's'),
    })
  console.log('A broken TSL module failed on both backends and named itself')
}

/** The library draws the pictures that the framework expects of it, on this machine and this browser. */
async function checkLibrary(page: Page) {
  const file = 'packages/core/tests/features/render/library-page.ts'
  const module = await loadShaders<typeof Library>(page, file)
  for (const webgl2 of [false, true]) {
    // oxlint-disable-next-line no-await-in-loop -- one GPU device at a time
    const { backend, device, results, problems } = await module.evaluate(
      (checks, legacy) => checks.checkLibrary(legacy),
      webgl2,
    )
    assert.equal(backend, webgl2 ? 'webgl2' : 'webgpu')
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
  await compile(page)
  // Plant a bad identifier in each shared fog function before composition, without editing the checkout.
  const file = 'packages/3d/src/modern/pbr/fog.ts'
  await assert.rejects(compile(page, { file, token: 'let optical=' }), {
    message: /pbr\/fog\.ts:7 WGSL .*missingShaderValue/,
  })
  await assert.rejects(compile(page, { file, token: 'float optical=' }), {
    message: /pbr\/fog\.ts:14 GLSL .*missingShaderValue/,
  })
  console.log('Broken WGSL and GLSL both failed at their source lines')
  await checkModules(page)
  await checkLibrary(page)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  await browser.close()
}
