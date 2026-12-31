import { uiGame } from '../fixtures/ui-v2/game.ts'
import { expect, open, screenIs, test } from '../lib/fixture.ts'
import type { Page } from '@playwright/test'
import { audit, lintStyles } from '../lib/audit/audit.ts'
import { contrast } from '../lib/audit/contrast.ts'
import { layoutBoxes, compareThemes } from '../lib/audit/layout-boxes.ts'
import { prepareScene, scenes, setInsets, viewports, type Frame } from '../lib/audit/scenes.ts'

test.use({ deviceScaleFactor: 2 })

test('the fixture boots with a sign, pickup, objective and five playable tabs', async ({ page, context }) => {
  const game = await uiGame()
  try {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await prepareScene(page, { frame: 'desk', view: 'hud', context: 'sign' })
    await open(page, game.url + '&sign&pickup')
    await screenIs(page, 'play')
    await expect(page.locator('.signpost')).toContainText('The bridge')
    await expect(page.locator('[data-notice="starCaught"]')).toBeVisible()
    await expect(page.getByText('Find the east gate').first()).toBeVisible()
    await page.keyboard.press('i')
    const tabs = page.locator('[data-tab-bar] > .tabs')
    await expect(tabs.getByRole('button')).toHaveCount(5)
    // oxlint-disable no-await-in-loop -- one tab can be active at a time
    for (const name of ['Inventory', 'Map', 'Journal', 'Skills', 'Shop']) {
      const tab = tabs.getByRole('button', { name, exact: true })
      await tab.click()
      await expect(tab).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.game-screen .items > *').first()).toBeVisible()
    }
    // oxlint-enable no-await-in-loop
    const spanish = await context.newPage()
    spanish.on('pageerror', (error) => errors.push(error.message))
    await prepareScene(spanish, { frame: 'se-l', view: 'hud', context: 'talk', stress: true })
    await open(spanish, game.url)
    await expect(spanish.locator('.automata-shell.text-2.contrast-2')).toBeVisible()
    await expect(spanish.getByText('Encuentra la puerta del este').first()).toBeVisible()
    await expect(spanish.locator('html')).toHaveCSS('--automata-safe-left', '47px')
    await spanish.close()
    expect(errors).toEqual([])
  } finally {
    await game.close()
  }
})

async function display(page: Page, markup: string, frame: Frame = 'desk', zeroInsets = false) {
  await page.setViewportSize(viewports[frame])
  const phone = frame === 'se-p' || frame === 'se-l'
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      body { margin: 0; background: white; }
      .automata-shell { position: absolute; inset: 0; }
      .automata-top-bar { position:absolute; top:var(--automata-safe-top); width:100%; height:52px }
      .automata-top-bar + .automata-shell { top:calc(52px + var(--automata-safe-top)); bottom:34px }
      .automata-controls-banner { position:absolute; inset:auto 0 0; height:34px }
      .hint { position:absolute; top:4px; height:14px }
      [data-part=menu] { position:absolute; inset:0 var(--automata-safe-right) 0 var(--automata-safe-left) }
      button { width:80px; height:44px; border:0; padding:0 }
    </style>
    ${phone ? '<div class="automata-top-bar"></div>' : ''}
    <main class="automata-shell">${markup}</main>
    ${phone ? '<div class="automata-controls-banner"><div class="hint">Jump</div></div>' : ''}
  `)
  await setInsets(page, frame, zeroInsets)
}

const menu = `<section data-part="menu">
  <div data-part="actions"><button data-tone="primary">Buy</button><button>Sell</button></div>
</section>`

test('the matrix has 40 distinct scenes and 17 in Spanish at maximum text size and contrast', () => {
  expect(scenes).toHaveLength(40)
  expect(new Set(scenes.map((scene) => JSON.stringify(scene))).size).toBe(40)
  expect(scenes.filter((scene) => scene.stress)).toHaveLength(17)
})

for (const frame of ['se-p', 'se-l', 'box', 'desk', 'zero'] as const) {
  test('exact frame and safe edges on ' + frame, async ({ page }) => {
    const zero = frame === 'zero'
    const size = zero ? 'se-l' : frame
    await display(page, menu, size, zero)
    expect((await audit(page, size, zero)).findings).toEqual([])
    await page.addStyleTag({ content: '.automata-shell { left:1px !important }' })
    expect((await audit(page, size, zero)).findings.map((issue) => issue.check)).toContain('frame')
  })
}

test('a safe-area intrusion and a legend two pixels above the indicator both fail', async ({ page }) => {
  await display(page, menu, 'se-l')
  await page.addStyleTag({ content: 'button:first-child {position:relative; left:-1px} .hint {top:6px}' })
  const { findings } = await audit(page, 'se-l')
  expect(findings.map((issue) => issue.check)).toEqual(expect.arrayContaining(['safe-area', 'home-indicator']))
})

test('32px target, overlapping parts and overlapping hit areas', async ({ page }) => {
  await display(page, '<button data-part="button">One</button><button data-part="button">Two</button>')
  expect((await audit(page, 'desk')).findings).toEqual([])
  await page.addStyleTag({ content: 'button + button { width:32px; height:32px; margin-left:-1px }' })
  expect((await audit(page, 'desk')).findings.map((issue) => issue.check).toSorted()).toEqual([
    'hit-overlap',
    'overlap',
    'target',
  ])
})

test('a second primary, repeated accessible name and nested frames', async ({ page }) => {
  await display(page, menu)
  await page
    .locator('button')
    .last()
    .evaluate((button) => {
      button.setAttribute('data-tone', 'primary')
      button.setAttribute('aria-label', 'Buy')
      button.setAttribute('data-part', 'button')
      button.parentElement!.style.border = '1px solid'
      button.outerHTML = '<div style="border:1px solid">' + button.outerHTML + '</div>'
    })
  expect((await audit(page, 'desk')).findings.map((issue) => issue.check).toSorted()).toEqual([
    'duplicate-label',
    'frame-depth',
    'primary',
  ])
})

test('the 24 by 24 grid catches HUD hits behind an open menu', async ({ page }) => {
  await display(page, '<div data-part="hud" style="position:absolute; inset:0"></div>' + menu)
  expect((await audit(page, 'desk')).hudHits).toBe(0)
  await page.addStyleTag({ content: '[data-part=menu] {pointer-events:none}' })
  const { findings, hudHits } = await audit(page, 'desk')
  expect(hudHits).toBe(576)
  expect(findings.map((issue) => issue.check)).toContain('hud-bleed')
})

test('every hidden scroll edge needs a fade and exposed edges lose it', async ({ page }) => {
  await display(
    page,
    `<div id="list" style="height:80px;overflow:auto;--fade-b:transparent;
    mask-image:linear-gradient(black 80%,var(--fade-b))"><div style="height:160px"></div></div>`,
  )
  expect((await audit(page, 'desk')).findings).toEqual([])
  await page.locator('#list').evaluate((list) => {
    list.scrollTop = list.scrollHeight
  })
  expect((await audit(page, 'desk')).findings).toEqual([
    { check: 'missing-fade', detail: 'list t' },
    { check: 'extra-fade', detail: 'list b' },
  ])
})

test('reports intentional ellipses separately from clipping, overflow and bounds', async ({ page }) => {
  await display(
    page,
    `<div style="width:50px;overflow:hidden">
    <div data-part="row" style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A long sentence</div>
  </div>`,
  )
  const clean = await audit(page, 'desk')
  expect(clean.ellipsis).toEqual(['A long sentence'])
  expect(clean.findings).toEqual([])
  await page.addStyleTag({ content: '[data-part=row] {text-overflow:clip!important; position:relative;left:-1px}' })
  expect((await audit(page, 'desk')).findings.map((issue) => issue.check).toSorted()).toEqual([
    'bounds',
    'clipped',
    'overflow',
  ])
})

test('stat height, objective position, persistent coverage and touch arc spacing', async ({ page }) => {
  await display(
    page,
    `<div data-part="hud" style="position:absolute;inset:0">
    <div data-part="stats" style="height:26px"><span data-part="stat">Score</span></div>
    <div data-part="objective" style="margin-top:2px">Reach the gate</div>
    <div data-part="arc" style="position:absolute;right:0;bottom:0;width:150px;height:114px">
      <button data-part="quick" style="position:absolute;right:6px;width:44px">Item</button>
      <button data-part="jump" style="position:absolute;right:0;bottom:0;width:56px;height:56px">Jump</button>
      <button data-part="interact" style="position:absolute;bottom:0;height:52px">Talk</button>
    </div>
  </div>`,
    'se-p',
  )
  expect((await audit(page, 'se-p')).findings).toEqual([])
  await page.addStyleTag({
    content: `
    [data-part=stats] {height:27px!important}
    [data-part=objective] {margin-top:200px!important}
    [data-part=quick] {top:1px}
    [data-part=jump] {height:57px!important}
  `,
  })
  expect((await audit(page, 'se-p')).findings.map((issue) => issue.check).toSorted()).toEqual([
    'arc',
    'arc-gap',
    'objective',
    'playfield',
    'stats',
  ])
})

test('contrast uses the blurred, translucent background with text hidden', async ({ page }) => {
  await display(
    page,
    `<div style="background:black">
    <div style="background:rgb(255 255 255 / 80%);backdrop-filter:blur(2px);padding:24px">
      <span>Readable</span> <span style="color:#999">Faint</span>
    </div></div>`,
  )
  const { runs, lowContrast } = await contrast(page)
  expect(runs).toHaveLength(2)
  expect(runs[0]!.ratio).toBeCloseTo(13.08, 1)
  expect(lowContrast).toHaveLength(1)
  expect(lowContrast[0]!.text).toBe('Faint')
  expect(lowContrast[0]!.ratio).toBeLessThan(4.5)
})

test('palette tokens and paint cannot move boxes, including fractional text offsets', async ({ page }) => {
  await display(page, '<span id="sample" style="display:inline-block">Sample</span>')
  const layout = ':root {--lane: 8px}'
  const themes = '[data-theme=retro] { --ink: black }'
  const gamefeel = '#sample {color:var(--ink)} #sample::before {position:absolute;content:"";width:4px}'
  expect(await lintStyles(page, { layout, themes, gamefeel })).toEqual({ tokens: [], paint: [] })
  const border = '[data-theme=retro] #sample { border: 1px solid }'
  const weight = '[data-theme=retro] #sample {font-weight:800}'
  const invalid = await lintStyles(page, {
    layout,
    themes: border + weight + ':root {--font-ui: serif;--lane:9px;--ts:2}',
    gamefeel: '#sample {width:2px} #sample::after {height:3px}',
  })
  expect(invalid.tokens.some((property) => property.startsWith('border'))).toBe(true)
  expect(invalid.tokens).toEqual(expect.arrayContaining(['font-weight', '--font-ui', '--lane', '--ts']))
  expect(invalid.paint).toEqual(expect.arrayContaining(['width', 'height']))
  const styles = await page.addStyleTag({ content: themes + gamefeel })
  const snapshot = async (theme: string) => {
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value
    }, theme)
    return layoutBoxes(page)
  }
  const base = await snapshot('base')
  const modern = await snapshot('modern')
  const clean = await snapshot('retro')
  expect(compareThemes({ base, modern, retro: clean })).toEqual({ baseModern: 0, baseRetro: 0, modernRetro: 0 })
  await styles.evaluate(
    (style, css) => {
      style.textContent = css
    },
    themes + gamefeel + border,
  )
  const retro = await snapshot('retro')
  expect(compareThemes({ base, modern, retro })).toEqual({ baseModern: 0, baseRetro: 2, modernRetro: 2 })
  await page.locator('#sample').evaluate((element) => {
    element.style.transform = 'translateX(0.25px)'
  })
  const moved = await snapshot('modern')
  const path = Object.keys(base).find((key) => key.includes('/SPAN[') && key.includes('/#text['))!
  expect(moved[path]!.x - base[path]!.x).toBe(0.25)
  expect(compareThemes({ base, modern: moved, retro }).baseModern).toBe(0.25)
  await page.locator('#sample').evaluate((element) => element.append(document.createElement('br')))
  expect(compareThemes({ base, modern, retro: await layoutBoxes(page) }).baseRetro).toBe(Infinity)
})
