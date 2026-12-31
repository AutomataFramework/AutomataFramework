import type { Page } from '@playwright/test'
import { insets, type ReplayScene } from './scenes.ts'

export async function auditReplay(page: Page, view: ReplayScene) {
  return page.evaluate(
    ({ scene, safe }) => {
      const root = document.querySelector('.automata-shell')!
      const all = (selector: string) =>
        [...root.querySelectorAll(selector)].filter((node) =>
          node.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
        )
      const box = (selector: string) => root.querySelector(selector)!.getBoundingClientRect()
      const failures: string[] = []
      const check = (ok: boolean, detail: string) => {
        if (!ok) failures.push(detail)
      }
      const bar = box('[data-part=replay-bar]')
      const stats = box('[data-part=stats]')
      const capsule = box('[data-part=system-bar]')
      const stage = root.getBoundingClientRect()
      const saving = scene.state === 'saving'
      const buttons = all('[data-part=system-bar] button, .replay-bar button, .replay-bar [role=slider]')
      check(buttons.length === (saving ? 1 : 10), 'targets ' + buttons.length)
      for (const button of buttons) {
        const rect = button.getBoundingClientRect()
        check(rect.width >= 44 && rect.height >= 44, 'small target ' + button.outerHTML)
      }
      const parts = all(
        '[data-part=stats], [data-part=stat], [data-part=system-bar], [data-part=system-bar] button, .replay-bar, .replay-bar :is(button, .line, .time, .speeds, .dot, .thumb, .rec, .made)',
      )
      check(stage.top >= safe.top && stats.top >= stage.top + 6, 'top inset')
      check(stage.bottom - bar.bottom === (scene.frame === 'desk' ? 16 : 8), 'bottom inset')
      check(bar.width === Math.min(640, stage.width - safe.left - safe.right - 16), 'bar width')
      if (safe.bottom) check(innerHeight - (scene.frame === 'se-p' ? 13 : 12) - bar.bottom >= 3, 'home indicator')
      for (const [index, first] of parts.entries()) {
        const a = first.getBoundingClientRect()
        check(
          a.left >= stage.left + safe.left &&
            a.right <= stage.right - safe.right &&
            a.top >= stage.top &&
            a.bottom <= Math.min(stage.bottom, innerHeight - safe.bottom),
          'outside safe area ' + first.className,
        )
        for (const second of parts.slice(index + 1)) {
          if (first.contains(second) || second.contains(first)) continue
          const b = second.getBoundingClientRect()
          check(
            a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top,
            'overlap ' + first.className + ' ' + second.className,
          )
        }
      }
      check(
        stats.top === capsule.top && capsule.left - stats.right >= 8,
        'capsule alignment ' + (capsule.left - stats.right),
      )
      check(capsule.width === 222 && capsule.height === 44, 'capsule ' + JSON.stringify(capsule))
      for (const button of all('[data-part=system-bar] button')) {
        const bounds = button.getBoundingClientRect()
        check(bounds.top === capsule.top && bounds.bottom === capsule.bottom, 'capsule row')
      }
      check(root.classList.contains('contrast-2') === Boolean(scene.stress || scene.contrast), 'contrast setting')
      for (const element of all('[data-part=stat], .replay-bar button, .replay-bar .time, .film-bar .rec')) {
        const bounds = element.getBoundingClientRect()
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        const range = document.createRange()
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent?.trim()) continue
          range.selectNodeContents(node)
          const run = range.getBoundingClientRect()
          check(
            run.left >= bounds.left - 0.5 &&
              run.right <= bounds.right + 0.5 &&
              run.top >= bounds.top - 0.5 &&
              run.bottom <= bounds.bottom + 0.5 &&
              element.scrollWidth <= element.clientWidth,
            'clipped ' + node.textContent,
          )
        }
      }
      const cells = all('[data-part=stat]')
      check(cells.length === 2, 'missing stats')
      const [first, second] = cells.map((cell) => cell.getBoundingClientRect())
      const wrapped = first!.top !== second!.top
      const separator = getComputedStyle(cells[1]!, '::before')
      const left = second!.left + parseFloat(separator.left)
      const right = left + parseFloat(separator.width)
      const values = cells.map((cell) => cell.querySelector('b')!.getBoundingClientRect())
      check(wrapped === (scene.stress === true && scene.frame === 'se-p'), 'unexpected wrapping')
      for (const cell of cells)
        check(
          cell.getBoundingClientRect().height <= parseFloat(getComputedStyle(cell).lineHeight) + 0.5,
          'wrapped cell',
        )
      if (wrapped) {
        check(
          right <= stats.left && getComputedStyle(root.querySelector('[data-part=stats]')!).overflow === 'hidden',
          'visible leading dot',
        )
        check(Math.abs(values[0]!.right - values[1]!.right) <= 0.5, 'misaligned values')
      } else {
        const name = cells[1]!.querySelector('.text > span')!.getBoundingClientRect()
        check(
          left >= stats.left &&
            right <= stats.right &&
            Math.abs((left + right - values[0]!.right - name.left) / 2) <= 0.5,
          'off-centre separator',
        )
      }
      if (saving) {
        check(Math.abs(box('.made i').width - box('.made').width * 0.6) <= 0.5, 'saving progress')
      } else {
        check(all('.save-choice [aria-pressed=true]').length === 1, 'save choice')
        check(all('.speeds [aria-checked=true]').length === 1, 'speed choice')
        const thumb = box('.replay-bar .thumb')
        const track = box('.replay-bar .track')
        const play = box('.replay-bar .play')
        const speeds = box('.replay-bar .speeds')
        const share = scene.state === 'playing' ? 0.55 : 1
        check(play.top === speeds.top && play.bottom === speeds.bottom, 'speed row')
        check(box('.replay-bar .time').left - thumb.right >= 8, 'thumb near time')
        check(Math.abs(thumb.top + thumb.height / 2 - track.top - track.height / 2) <= 0.5, 'thumb off track')
        check(
          Math.abs(thumb.left + thumb.width / 2 - track.left - track.width * share) <= 0.5,
          'thumb share ' + getComputedStyle(root.querySelector('.replay-bar .line')!).getPropertyValue('--share'),
        )
        const dots = all('.replay-bar .dot')
        check(dots.length === 3, 'missing marks')
        for (const [index, dot] of dots.entries()) {
          const at = [0.32, 0.48, 1][index]!
          const mark = dot.getBoundingClientRect()
          check(mark.bottom <= track.top && thumb.top - mark.bottom >= 4, 'mark near thumb')
          check(Math.abs(mark.left + mark.width / 2 - track.left - track.width * at) <= 0.5, 'mark position ' + index)
          const passed = at <= share
          check(dot.classList.contains('passed') === passed, 'passed ' + index)
        }
      }
      return failures
    },
    { scene: view, safe: view.zeroInsets ? insets.desk : insets[view.frame] },
  )
}
