import { limitExtensions } from '../../tests/lib/three-extensions.ts'
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../../packages/shell/tests/lib/test-game.ts'
import { chromium3DLaunchOptions } from '../../tests/lib/chromium-3d.ts'
import { instrument, lateCardPasses, play, type Run } from './driver.ts'
import { shaders } from './inventory.ts'
import { plainData } from './plain-data.ts'

export function games() {
  const examples = readdirSync('packages/examples-3d').filter((name) =>
    existsSync('packages/examples-3d/' + name + '/src/main.ts'),
  )
  return [...examples, 'sample-3d', 'starter', 'starter-3d', 'shell']
}

export async function withBuild<Value>(read: (directory: string) => Promise<Value>, unify = false) {
  const directory = mkdtempSync(join(tmpdir(), 'characterization-'))
  try {
    // Use the preview's Node encoder even when Bun runs the comparison. The keeper GLB embeds a compressed PNG.
    execFileSync('node', ['scripts/preview.ts', 'build', directory], {
      env: { ...process.env, AUTOMATA_CHARACTERIZE: '1', AUTOMATA_UNIFY: unify ? '1' : '', TEST_WORKER_INDEX: '' },
      stdio: 'inherit',
    })
    return await read(directory)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

export async function measure(directory: string, timing: boolean) {
  const browser = await chromium.launch(chromium3DLaunchOptions(process.platform, ''))
  const server = await serve(directory)
  async function visit(name: string, webgl = false, look?: string) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
    const path = name === 'shell' ? '' : name + '/'
    const options = look ? 'look=' + (look === 'automata' ? 'plain' : look) : ''
    try {
      await limitExtensions(page)
      await page.addInitScript(instrument, { webgl, timing })
      await page.addInitScript('window.inspectData = ' + plainData.toString())
      await page.goto(server.url + path + '?' + options)
      await page.waitForFunction(() => !!window.corpus)
      if (!look)
        return await page.evaluate(play, {
          name,
          timing,
          quality: 2,
          cardPasses: lateCardPasses.get(name),
        } satisfies Run)
      for (const tier of ['low', 'medium', 'high', 'ultra']) {
        const quality = tier === 'low' ? 1 : tier === 'medium' ? 2 : 3
        const key = [webgl ? 'webgl2' : 'webgpu', look, tier].join('/')
        const ultra = tier === 'ultra' && (look === 'vintage' || (!webgl && look === 'modern'))
        // oxlint-disable-next-line no-await-in-loop -- each tier is activated on the same stage.
        const { frame } = await page.evaluate(play, {
          name,
          timing,
          quality,
          ultra,
          look,
          cardPasses: lateCardPasses.get(key),
        } satisfies Run)
        if (frame?.renderer !== (webgl ? 'webgl2' : 'webgpu')) throw Error('Unexpected renderer for ' + key)
        frames[key] = frame
      }
    } catch (error) {
      throw Error(
        name + ' ' + options + ': ' + String(error) + ' ' + (await page.locator('body').innerText()).slice(0, 350),
        { cause: error },
      )
    } finally {
      await page.close()
    }
  }
  const frames: Record<string, unknown> = {}
  try {
    const states: Record<string, string[]> = {}
    const findings: Record<string, string[]> = {}
    const times: Record<string, { tickMs: number; frameMs: number }> = {}
    for (const name of games()) {
      console.log(name)
      // oxlint-disable-next-line no-await-in-loop -- use one GPU at a time.
      const { data, frame, times: sample } = (await visit(name))!
      if (timing) times[name] = sample!
      else {
        states[name] = data!.hashes
        findings[name] = data!.findings
        if (frame && 'colour' in frame && frame.renderer !== 'webgpu') throw Error('WebGPU unavailable for ' + name)
        frames[name] = frame
      }
    }
    if (!timing) {
      for (const webgl of [false, true])
        for (const look of ['plain', 'automata', 'vintage', 'modern']) {
          const name = look === 'modern' ? 'modern' : 'looks'
          console.log(webgl ? 'webgl2' : 'webgpu', look)
          // oxlint-disable-next-line no-await-in-loop -- open each look in isolation.
          await visit(name, webgl, look)
        }
    }
    return {
      chromium: browser.version(),
      states,
      findings,
      frames,
      times,
      shaders: timing ? [] : await shaders(browser),
    }
  } finally {
    await browser.close()
    await server.close()
  }
}
