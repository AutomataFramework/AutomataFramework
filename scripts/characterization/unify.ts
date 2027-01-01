import type { Page } from '@playwright/test'
import type { Stage3D } from '@automataframework/3d'
import { limitExtensions } from '../../tests/lib/three-extensions.ts'
import { instrument, lateCardGames, lateCardPasses, play, type Run } from './driver.ts'
import { plainData } from './plain-data.ts'

type Tier = 'low' | 'medium' | 'high' | 'ultra'
export type View = {
  game: string
  look: 'modern' | 'vintage'
  tiers: Tier[]
  variant?: string
  query?: string
  gallery?: Run['gallery']
}

export function views(games: string[]) {
  const result: View[] = []
  for (const mode of ['painted', 'lamps', 'both'])
    result.push({
      game: 'looks',
      look: 'vintage',
      variant: '0c/' + mode,
      query: 'vertexLight=' + mode,
      tiers: ['medium'],
    })
  for (const pixel of ['low', 'high'])
    result.push({
      game: 'looks',
      look: 'vintage',
      variant: '0d/vintage-' + pixel + '-pixel',
      query: 'pixel=' + pixel,
      tiers: ['medium'],
    })
  function gallery(variant: string, query: string, tier: Tier, settings?: Run['gallery']) {
    result.push({ game: 'modern', look: 'modern', variant, query, tiers: [tier], gallery: settings })
  }
  gallery('1e/ultra', 'clouds=volume&sky=scattering', 'ultra')
  for (const sky of ['day', 'sun', 'air']) gallery('1a/' + sky, 'sky=scattering', 'medium')
  gallery('1b/morning', 'time=day', 'medium', { tick: 0 })
  gallery('1b/noon', 'time=day', 'medium', { tick: 1800 })
  gallery('1b/sunset', 'time=day', 'medium', { tick: 3600 })
  gallery('1c/base', 'fog=froxel', 'medium')
  gallery('1c/raised', 'fog=froxel', 'medium', { pitch: 0.3 })
  gallery('1c/turn', 'fog=froxel', 'medium', { yaw: 1.4 })
  gallery('1c/settled', 'fog=froxel', 'medium', { settle: 10 })
  gallery('1e/layer', 'clouds=layer&sky=scattering', 'medium')
  gallery('1e/high', 'clouds=volume&sky=scattering', 'high')
  gallery('1e/plane', 'clouds=layer', 'high')
  for (const game of games)
    for (const look of ['vintage', 'modern'] as const)
      result.push({ game, look, tiers: ['low', 'medium', 'high', 'ultra'] })
  return result
}

export async function prepare(page: Page, backend: string) {
  await limitExtensions(page)
  await page.addInitScript(instrument, { webgl: backend === 'webgl2', timing: false })
  await page.addInitScript('window.inspectData = ' + plainData.toString())
}

export async function capture(page: Page, url: string, backend: string, view: View) {
  const { game, look, tiers, variant, query, gallery } = view
  await page.goto(url + '?look=' + look + (query ? '&' + query : ''))
  // The first frame compiles the scene before the capture driver becomes available.
  await page.waitForFunction(() => !!window.corpus, undefined, { timeout: 120_000 })
  if (query === 'sky=scattering') {
    await page.evaluate(async (sky) => {
      const direction = { x: sky === '1a/day' ? 0 : 0.5, y: 0.25, z: -1 }
      await window.unifyModern!.update({ sun: { direction3D: direction, colour: [1, 1, 1], strength: 1, lux: 100000 } })
      if (sky === '1a/air')
        Reflect.set(window, 'unifyScattering', {
          rayleigh: [0.02, 0.01, 0.005],
          mie: 0.005,
          mieDirection: 0.75,
          ozone: 1,
          ground: [0.1, 0.2, 0.3],
        })
    }, variant)
  }
  // The cloud preview consumes the shell's first quality selection before accepting player choices.
  if (query?.includes('clouds=')) await page.evaluate(() => window.corpus.stage.looks!.setQuality('medium'))
  const frames = []
  // Capture the default inlay frame before a tier switch allocates new compute passes.
  const inlay = game === 'coplanar' && backend === 'webgpu' && look === 'modern'
  for (const tier of inlay ? ['medium', 'low', 'high', 'ultra'] : tiers) {
    const name = [backend, game, look, tier, ...(variant ? [variant] : [])].join('/')
    const ultra = tier === 'ultra' && (look === 'vintage' || backend === 'webgpu')
    // oxlint-disable-next-line no-await-in-loop -- switch tiers on the same stage, as in the original lock.
    const { frame } = await page.evaluate(play, {
      name,
      timing: false,
      look,
      ...(gallery && { gallery }),
      ultra,
      quality: tier === 'low' ? 1 : tier === 'medium' ? 2 : 3,
      cardPasses: lateCardGames.has(game) ? lateCardPasses.get([backend, look, tier].join('/')) : undefined,
    } satisfies Run)
    if (!frame || !('colour' in frame) || frame.renderer !== backend) throw Error('Unexpected renderer for ' + name)
    // oxlint-disable-next-line no-await-in-loop -- read each trace before the next draw.
    const graph = await page.evaluate((expected) => {
      const stage = window.corpus.stage as typeof window.corpus.stage & Stage3D
      if (stage.looks!.current() !== expected) throw Error('Unexpected look: ' + stage.looks!.current())
      return stage.trace3D().flatMap((row) => {
        const { node, reads, writes } = row as typeof row & { reads?: string[]; writes?: string[] }
        if (reads && writes) return [{ name: node, reads, writes }]
        if (!row.skipped && node !== 'raw') throw Error('Missing declarations for ' + node)
        return []
      })
    }, look)
    if (!graph.length) throw Error('Empty graph for ' + name)
    const { nodes: _nodes, ...hashes } = frame
    frames.push({ name, frame: inlay && tier === 'medium' ? frame : hashes, graph })
  }
  return frames
}
