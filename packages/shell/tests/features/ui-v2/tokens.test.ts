import { checkFile, type ContentKind } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parseCss } from 'svelte/compiler'
import { formatKinds, themeSchema } from '../../../src/formats/screen-schemas.ts'
import { applyTheme } from '../../../src/ui-v2/apply.ts'
import { namesFromCss, tokenName, tokenNames } from '../../../src/ui-v2/tokens.ts'

const css = readFileSync(new URL('../../../src/ui-v2/themes.css', import.meta.url), 'utf8')
const theme = { kind: 'theme', id: 'theme', format: 1 } as const

test('every style declares or inherits every paint token once and contrast only overrides paint', () => {
  const layout = [
    '--ts',
    '--touch-min',
    '--pad',
    '--pt',
    '--pl',
    '--pr',
    '--pb',
    '--sys-w',
    '--stick',
    '--raise',
    '--row',
    '--compact',
    '--tile-min',
  ]
  const defaults = '.automata-shell[data-theme]'
  const inherited: Record<string, string[]> = {
    [defaults]: [],
    ".automata-shell[data-theme='modern']": [
      '--on-solid-2',
      '--r-pill',
      '--r-round',
      '--smooth',
      '--icon-render',
      '--sheet-frame',
      '--menu-outline',
      '--menu-outline-offset',
      '--sel-ring',
      '--tab-on-ink',
      '--tab-on-bg',
      '--tab-line',
      '--tile-mark',
      '--row-mark',
      '--tab-mark',
      '--node-mark',
      '--btn-ptr',
      '--notch-hud',
      '--notch-menu',
      '--pip-turn',
      '--edge-lit',
      '--paper',
      '--navy',
      '--gold',
      '--window',
      '--map-wall',
      '--map-door',
      '--map-room-label',
      '--map-player',
      '--map-player-line',
    ],
    ".automata-shell[data-theme='retro']": [
      '--hud-blur',
      '--menu-blur',
      '--reticle-glow',
      '--tab-glow',
      '--menu-ticks',
      '--pip-gear',
      '--glass',
      '--tick-c',
      '--map-wall',
      '--map-door',
      '--map-room-label',
      '--map-player',
      '--map-player-line',
    ],
  }
  expect(namesFromCss(css)).toEqual(tokenNames)
  const selectors = []
  for (const rule of parseCss(css).children) {
    if (rule.type !== 'Rule') throw Error('Expected a theme rule')
    const selector = css.slice(rule.prelude.start, rule.prelude.end)
    selectors.push(selector)
    const names = rule.block.children.map((declaration) => {
      if (declaration.type !== 'Declaration') throw Error('Expected a paint token')
      const name = declaration.property
      expect(name).toMatch(/^--[a-z0-9-]+$/)
      expect(name).not.toMatch(/^--(?:font|automata-safe-)/)
      expect(layout).not.toContain(name)
      expect(tokenName.safeParse(name).success).toBe(true)
      return name
    })
    expect(new Set(names).size).toBe(names.length)
    if (!selector.endsWith('.contrast-2'))
      expect([...names, ...inherited[selector]!].toSorted()).toEqual(tokenNames.toSorted())
  }
  expect(selectors).toEqual([
    defaults,
    ".automata-shell[data-theme='modern']",
    ".automata-shell[data-theme='retro']",
    '.automata-shell[data-theme].contrast-2',
    ".automata-shell[data-theme]:not([data-theme='retro']).contrast-2",
    ".automata-shell[data-theme='retro'].contrast-2",
  ])
})

test('format 1 accepts individual overrides up to 2000 characters', () => {
  const file = { ...theme, style: 'modern', tokens: { '--map-floor': 'a'.repeat(2000) } } as const
  expect(themeSchema.parse(file)).toEqual(file)
  expect(themeSchema.safeParse({ ...theme, tokens: { '--accent': 'a'.repeat(2001) } }).success).toBe(false)
  expect(themeSchema.safeParse({ ...theme, style: 'pixel' }).success).toBe(false)
  expect(themeSchema.safeParse({ ...theme, tokens: { '--pad': '0' } }).success).toBe(false)
})

test('a misspelt token points to its line and suggests a close name', () => {
  const entry = { kind: 'theme', id: 'theme', path: 'config/theme.json' }
  const text = JSON.stringify({ ...theme, tokens: { '--map-flooor': 'red' } }, null, 2)
  const result = checkFile(text, entry, { theme: formatKinds['theme'] as ContentKind })
  if (result.ok) throw Error('Unknown token accepted')
  expect(result.problems).toEqual([
    {
      file: entry.path,
      line: 6,
      message: '"--map-flooor" is not a theme token.',
      fix: 'Did you mean "--map-floor"?',
    },
  ])
})

test('cleanup removes only the theme overrides and pixel art still defaults to base', () => {
  const values = new Map([['--ts', '1']])
  const root = {
    dataset: {} as DOMStringMap,
    style: {
      setProperty(name: string, value: string | null) {
        values.set(name, value ?? '')
      },
      removeProperty(name: string) {
        const old = values.get(name)
        values.delete(name)
        return old ?? ''
      },
    },
  }
  const cleanup = applyTheme(root, { ...theme, style: 'retro', tokens: { '--accent': 'red', '--map-wall': 'blue' } })
  expect(root.dataset.theme).toBe('retro')
  expect(values.get('--accent')).toBe('red')
  expect(values.get('--map-wall')).toBe('blue')
  cleanup()
  expect(root.dataset.theme).toBeUndefined()
  expect([...values]).toEqual([['--ts', '1']])
  applyTheme(root, { ...theme, pixelArt: true })
  expect(root.dataset.theme).toBe('base')
})
