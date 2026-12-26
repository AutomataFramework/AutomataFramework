import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import type { RemoteClient, ScreenProblem } from '@automataframework/core'
import { open, screenIs } from '../lib/fixture.ts'
import { devGame } from '../lib/live-game.ts'

const faults = `
  <style>
    .faults {position:absolute; inset:0; background:white; color:black; font:16px/20px sans-serif}
    .faults > * {position:absolute;left:10px;top:10px}
    .faults button {width:100px;height:45px}
  </style>
  <div class="faults">
    <span id="pale" style="color:#aaa">Pale</span>
    <button id="tiny" style="width:25px;height:25px;top:40px">X</button>
    <button id="first" style="top:80px">One</button>
    <button id="second" style="top:80px;left:75px">Two</button>
    <div id="short" style="top:140px;overflow:hidden;white-space:nowrap;width:24px">Long text</div>
    <div id="split" data-single-line style="top:170px;width:58px">Long words</div>
    <span id="escaped" style="top:235px;left:-8px">Outside</span>
    <button id="empty" style="top:265px"></button>
    <button id="order" tabindex="2" style="top:330px">Back</button>
    <div id="moving" style="top:405px">Moves</div>
  </div>`

test('A-30c screen checks find nine planted faults and leave the shell and saved settings intact', async ({
  page,
}, info) => {
  const live = await devGame()
  try {
    const entry = join(live.dir, 'src/main.ts')
    writeFileSync(
      entry,
      readFileSync(entry, 'utf8').replace(
        'const game = testGame',
        `
    import {developModule,connectRemote,memoryPorts,serveRemote,createFeel,rendererHost} from '@automataframework/core'
    window.__automataModules=()=>[developModule(),
      createFeel({kind:'feel',format:1,id:'feel',entries:[{id:'impact',event:'hit',camera:{trauma:1},flash:{strength:1},hitstopTicks:8}]}),
      {name:'probe',build(){},async openRenderer(renderer){
        const [tool,game]=memoryPorts({origin:location.origin,token:'page'})
        serveRemote(renderer,game)
        window.client=connectRemote(tool)
        window.pictureSettings=()=>({motion:rendererHost(renderer).motion,flash:rendererHost(renderer).hitFlash})
      }}]
    const game = testGame`,
      ),
    )
    await open(page, live.url)
    await page.evaluate(() => window['__automata'].send('skip'))
    await screenIs(page, 'menu')
    await page.evaluate(() => window['__automata'].send('new-game'))
    await screenIs(page, 'play')
    await page.waitForFunction(() => window['__automata'].state()?.tick > 1)
    const result = await page.evaluate(async (html) => {
      const { client, pictureSettings } = window as unknown as {
        client: RemoteClient
        pictureSettings(): { motion: number; flash: boolean }
      }
      const before = pictureSettings()
      const { call } = client
      await call('time.pause')
      const shell = document.querySelector<HTMLElement>('.automata-shell')!
      const original = shell.className
      const saved = JSON.stringify(localStorage)
      const hash = await call('simulation.hash')
      const focused = document.activeElement
      const language = document.documentElement.lang
      const screens = new Set<string>()
      const observer = new MutationObserver(() => {
        const root = document.querySelector<HTMLElement>('.automata-shell[inert]')
        const view = root?.querySelector<HTMLElement>('.view')
        if (!view || view.querySelector('.faults')) return
        for (const child of view.children) (child as HTMLElement).style.display = 'none'
        view.insertAdjacentHTML('beforeend', html)
        view
          .querySelector('#moving')!
          .animate([{ transform: 'none' }, { transform: 'translateX(4px)' }], { duration: 1000, iterations: Infinity })
      })
      observer.observe(shell.parentElement!, { childList: true })
      const found = (await call('screens.check', {
        screens: ['menu'],
        sizes: ['phone'],
        languages: ['en'],
      })) as ScreenProblem[]
      observer.disconnect()
      const seen = new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.addedNodes)
            if (node instanceof HTMLElement && node.inert)
              screens.add(node.dataset.screen + ' ' + node.lang + ' ' + node.style.width)
      })
      seen.observe(shell.parentElement!, { childList: true })
      const report = (await call('screens.check')) as ScreenProblem[]
      seen.disconnect()
      await call('access.preview', {
        motion: 2,
        hitFlash: false,
        shakeStrength: 0,
        buzz: false,
        rumbleStrength: 0,
        textSize: 2,
        contrast: 2,
        palette: 3,
      })
      const changed = shell.className
      const picturePreview = pictureSettings()
      await call('access.preview', null)
      await call('feel.preview', { event: 'hit', strength: 1 })
      const picture = window.document.querySelector('canvas')!
      const shaken = picture.style.translate
      await call('access.preview', { textSize: 2 })
      client.close()
      await Promise.resolve()
      return {
        found,
        report,
        sizes: [...screens],
        changed,
        picturePreview,
        shaken,
        restored:
          JSON.stringify(before) === JSON.stringify(pictureSettings()) &&
          original === shell.className &&
          focused === document.activeElement &&
          document.querySelectorAll('.automata-shell').length === 1 &&
          language === document.documentElement.lang &&
          JSON.stringify(localStorage) === saved &&
          hash === window['__automata'].hash() &&
          !picture.style.translate,
      }
    }, faults)
    await info.attach('screen findings', {
      body: JSON.stringify(result.report, null, 2),
      contentType: 'application/json',
    })
    expect(result.found.map((item) => [item.element, item.check])).toEqual([
      ['pale', 'contrast'],
      ['tiny', 'target'],
      ['second', 'overlap'],
      ['short', 'cut'],
      ['split', 'wrap'],
      ['escaped', 'safeArea'],
      ['empty', 'name'],
      ['order', 'focus'],
      ['moving', 'movement'],
    ])
    expect(result.sizes).toHaveLength(15 * 6 * 2)
    expect(result.picturePreview).toEqual({ motion: 2, flash: false })
    expect(result.changed).toContain('motion-2')
    expect(result.changed).toContain('text-2')
    expect(result.changed).toContain('contrast-2')
    expect(result.shaken).toBeTruthy()
    expect(result.restored).toBe(true)
  } finally {
    await live.close()
  }
})
