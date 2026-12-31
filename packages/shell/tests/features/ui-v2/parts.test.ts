import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { partNames } from '../../../src/ui-v2/parts.ts'

test('shell and extension markup use registered parts and exercise the HUD and menu shell', () => {
  const known = new Set<string>(partNames)
  const used = new Set<string>()
  for (const name of ['shell', 'extensions']) {
    const root = join(import.meta.dirname, '../../../../', name, 'src')
    for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.svelte')) continue
      const markup = readFileSync(join(root, file), 'utf8').split('<style')[0]!
      for (const [, double, single] of markup.matchAll(/\sdata-part\s*=\s*(?:"([^"]*)"|'([^']*)'|[^\s>]+)/g)) {
        const part = double ?? single ?? ''
        expect(known.has(part), file + ' ' + part).toBe(true)
        used.add(part)
      }
    }
  }
  for (const part of [
    'hud',
    'stats',
    'stat',
    'objective',
    'system-bar',
    'replay-bar',
    'hud-button',
    'minimap',
    'toast',
    'caption',
    'stick',
    'knob',
    'arc',
    'jump',
    'interact',
    'quick',
    'prompt',
    'keycap',
    'scrim',
    'menu',
    'menu-head',
    'menu-title',
    'purse',
    'menu-close',
    'tabbar',
    'tab',
    'menu-foot',
  ])
    expect(used.has(part), part).toBe(true)
})
