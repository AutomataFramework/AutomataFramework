import type { Page } from '@playwright/test'
import { insets, viewports, type Frame } from './scenes.ts'

type Finding = { check: string; detail: string }

function duplicateLabels(tree: unknown): Finding[] {
  const names = new Set<string>()
  const duplicates: Finding[] = []
  function visit(node: unknown) {
    if (Array.isArray(node)) return node.forEach(visit)
    if (!node || typeof node !== 'object') return
    const { role, name, children } = node as { role?: string; name?: string; children?: unknown }
    if (name && ['button', 'link', 'tab'].includes(role ?? '')) {
      if (names.has(name)) duplicates.push({ check: 'duplicate-label', detail: name })
      names.add(name)
    }
    visit(children)
  }
  visit(tree)
  return duplicates
}

// oxlint-disable unicorn/consistent-function-scoping -- evaluations run in the browser without the module scope
export async function audit(page: Page, viewportName: Frame, zeroInsets = false) {
  const report = await page.evaluate(
    async ({ frame, size, safe }) => {
      await document.fonts.ready
      const findings: Finding[] = []
      const ellipsis: string[] = []
      function fail(check: string, detail: string) {
        findings.push({ check, detail })
      }
      const rect = (element: Element) => element.getBoundingClientRect()
      const name = (element: Element) => element.getAttribute('data-part') || element.id || element.tagName
      const visible = (element: Element) =>
        !element.closest('[inert]') && element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      const all = (selector: string, root: ParentNode = document) =>
        [...root.querySelectorAll(selector)].filter(visible)
      const parts = (part: string, root?: ParentNode) => all('[data-part="' + part + '"]', root)
      const stage = document.querySelector('.automata-shell')
      if (!stage) throw new Error('The game box is missing')
      const box = rect(stage)
      const menu = parts('menu')[0]
      const hud = parts('hud')[0]
      const controls = all('button, a[href], [role=tab], [role=button], [data-hit]')
      const boxes = all('[data-part]')
      const phone = frame === 'se-p' || frame === 'se-l'
      const bar = all('.automata-top-bar')[0]
      const strip = all('.automata-controls-banner')[0]
      function exact(element: Element | undefined, x: number, y: number, width: number, height: number, label: string) {
        const actual = element && rect(element)
        if (!actual || actual.x !== x || actual.y !== y || actual.width !== width || actual.height !== height)
          fail('frame', label + ' ' + JSON.stringify(actual))
      }
      if (innerWidth !== size.width || innerHeight !== size.height || devicePixelRatio !== 2)
        fail('viewport', [innerWidth, innerHeight, devicePixelRatio].join(' × '))
      const top = phone ? safe.top + 52 : 0
      const boxHeight = size.height - top - (phone ? 34 : 0)
      exact(stage, 0, top, size.width, boxHeight, 'box')
      if (phone) {
        exact(bar, 0, safe.top, size.width, 52, 'top bar')
        exact(strip, 0, size.height - 34, size.width, 34, 'strip')
        if (menu) exact(menu, safe.left, top, size.width - safe.left - safe.right, boxHeight, 'menu')
      } else if (bar || strip) fail('frame', 'unexpected host bars')
      if (strip && safe.bottom) {
        const legend = all('.hint, .hint *, [data-legend], [data-legend] *', strip)
        const gap = size.height - (frame === 'se-p' ? 13 : 12) - Math.max(...legend.map((item) => rect(item).bottom))
        if (!legend.length || gap < 3) fail('home-indicator', legend.length ? String(gap) : 'missing legend')
      }

      function intersect(first: DOMRect, second: DOMRect) {
        const x = Math.max(first.left, second.left)
        const y = Math.max(first.top, second.top)
        return new DOMRect(
          x,
          y,
          Math.max(0, Math.min(first.right, second.right) - x),
          Math.max(0, Math.min(first.bottom, second.bottom) - y),
        )
      }
      const scrolls = (overflow: string) => ['auto', 'scroll'].includes(overflow)
      function visibleBox(element: Element) {
        let area = rect(element)
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent)
          if (scrolls(style.overflowX) || scrolls(style.overflowY)) area = intersect(area, rect(parent))
        }
        return area
      }
      function overlaps(elements: Element[], check: string) {
        const areas = elements.map(visibleBox)
        for (const [index, first] of elements.entries()) {
          for (let other = index + 1; other < elements.length; other++) {
            const second = elements[other]!
            if (first.contains(second) || second.contains(first)) continue
            const area = intersect(areas[index]!, areas[other]!)
            if (area.width * area.height > 0.5) fail(check, name(first) + ' / ' + name(second))
          }
        }
      }
      overlaps(boxes, 'overlap')
      overlaps(controls, 'hit-overlap')
      for (const control of controls) {
        const { width, height } = rect(control)
        if (width < 43.99 || height < 43.99) fail('target', name(control) + ' ' + width + ' × ' + height)
      }
      const viewport = new DOMRect(0, 0, size.width, size.height)
      const outside = (area: DOMRect, limit: DOMRect) =>
        area.left < limit.left || area.right > limit.right || area.top < limit.top || area.bottom > limit.bottom
      const safeBox = new DOMRect(
        safe.left,
        safe.top,
        size.width - safe.left - safe.right,
        size.height - safe.top - safe.bottom,
      )
      for (const element of new Set([...boxes, ...controls])) {
        const area = visibleBox(element)
        if (!area.width || !area.height) continue
        if (
          (controls.includes(element) || element.closest('[data-part=hud],[data-part=menu]')) &&
          outside(area, safeBox)
        )
          fail('safe-area', name(element))
        if (
          outside(area, stage.contains(element) ? box : viewport) ||
          (menu?.contains(element) && outside(area, rect(menu)))
        )
          fail('bounds', name(element))
      }
      function fades(element: Element, style: CSSStyleDeclaration) {
        const horizontal = scrolls(style.overflowX)
        const vertical = scrolls(style.overflowY)
        if (!horizontal && !vertical) return
        const edges = {
          l: horizontal && element.scrollLeft > 0,
          r: horizontal && element.scrollLeft + element.clientWidth < element.scrollWidth,
          t: vertical && element.scrollTop > 0,
          b: vertical && element.scrollTop + element.clientHeight < element.scrollHeight,
        }
        for (const [edge, needed] of Object.entries(edges)) {
          const faded = style.maskImage !== 'none' && style.getPropertyValue('--fade-' + edge).trim() === 'transparent'
          if (needed !== faded) fail(needed ? 'missing-fade' : 'extra-fade', name(element) + ' ' + edge)
        }
      }
      for (const element of new Set([...all('*', stage), stage, ...controls])) {
        const style = getComputedStyle(element)
        fades(element, style)
        if (
          !boxes.includes(element) &&
          !controls.includes(element) &&
          ![...element.childNodes].some((node) => node instanceof Text && node.data.trim())
        )
          continue
        if (style.display !== 'inline' && element instanceof HTMLElement) {
          if (!scrolls(style.overflowX) && element.scrollWidth > element.clientWidth) {
            if (style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap' && style.overflowX === 'hidden')
              ellipsis.push(element.textContent?.trim() ?? '')
            else fail('overflow', name(element))
          }
          // A glyph can paint beyond a line box with visible overflow. Check its clipping ancestors below.
          const clips = style.overflowY === 'hidden' || style.overflowY === 'clip'
          if (
            (clips || boxes.includes(element) || controls.includes(element)) &&
            !scrolls(style.overflowY) &&
            element.scrollHeight > element.clientHeight
          )
            fail('clipped', name(element))
        }
        const area = visibleBox(element)
        if (!area.width || !area.height) continue
        for (let parent = element.parentElement; parent; parent = parent.parentElement) {
          const boundary = getComputedStyle(parent)
          // The game and host bars are positioned against the viewport. Their static body has no flow height.
          const limit =
            (parent === document.body && !parent.clientHeight) || parent === document.documentElement
              ? viewport
              : rect(parent)
          if (
            (['hidden', 'clip'].includes(boundary.overflowX) && (area.left < limit.left || area.right > limit.right)) ||
            (['hidden', 'clip'].includes(boundary.overflowY) && (area.top < limit.top || area.bottom > limit.bottom))
          ) {
            fail('clipped', name(element) + ' by ' + name(parent))
            break
          }
        }
      }

      function playfield(root: Element) {
        const center = new DOMRect(box.x + box.width * 0.2, box.y + box.height * 0.2, box.width * 0.6, box.height * 0.6)
        const persistent = all(
          '[data-persist], [data-part=stats], [data-part=objective], [data-part=system-bar], [data-part=minimap], [data-part=stick], [data-part=jump], [data-part=quick], [data-part=interact], [data-part=prompt]',
          root,
        )
        const areas = persistent
          .map((element) => intersect(rect(element), center))
          .filter((area) => area.width && area.height)
        // Sweep x intervals and merge y intervals so nested parts count only once.
        const edges = [...new Set(areas.flatMap((area) => [area.left, area.right]))].toSorted((a, b) => a - b)
        let covered = 0
        for (const [index, left] of edges.slice(0, -1).entries()) {
          let bottom = center.top
          for (const area of areas
            .filter((candidate) => candidate.left <= left && candidate.right > left)
            .toSorted((a, b) => a.top - b.top)) {
            covered += (edges[index + 1]! - left) * Math.max(0, area.bottom - Math.max(bottom, area.top))
            bottom = Math.max(bottom, area.bottom)
          }
        }
        if (covered > (frame === 'box' ? 0.02 : 0) * center.width * center.height) fail('playfield', String(covered))
      }
      function stats(root: Element) {
        const rows = parts('stats', root)
        const row = rows[0]
        if (!row || rows.length !== 1) return fail('stats', 'expected one row')
        const scale = parseFloat(getComputedStyle(row).getPropertyValue('--ts') || '1')
        const bounds = rect(row)
        const tops = new Set(parts('stat', row).map((cell) => rect(cell).top))
        if (tops.size !== 1 || !Number.isFinite(scale) || Math.abs(bounds.height - (18 * scale + 8)) > 0.01)
          fail('stats', String(bounds.height))
        const objectives = parts('objective', root)
        const objective = objectives[0]
        if (!objective || objectives.length !== 1) return fail('objective', 'expected one objective')
        const goal = rect(objective)
        const range = document.createRange()
        const lines = new Set<number>()
        const words = document.createTreeWalker(objective, NodeFilter.SHOW_TEXT)
        for (let word = words.nextNode(); word; word = words.nextNode()) {
          if (!word.textContent?.trim()) continue
          range.selectNodeContents(word)
          for (const line of range.getClientRects()) if (line.width && line.height) lines.add(line.top)
        }
        const aligned =
          box.height <= 240
            ? goal.top < bounds.bottom && goal.bottom > bounds.top && goal.left >= bounds.right
            : goal.top - bounds.bottom === 2 && goal.left === bounds.left
        if (!aligned || !lines.size || lines.size > 2) fail('objective', String(goal.top - bounds.bottom))
      }
      function arc(root: Element) {
        const arcs = parts('arc', root)
        const group = arcs[0]
        if (!group && frame === 'desk') return
        if (!group || arcs.length !== 1) return fail('arc', 'expected one arc')
        const buttons = controls.filter((control) => group.contains(control))
        const quick = parts('quick', group)[0],
          jump = parts('jump', group)[0],
          interact = parts('interact', group)[0]
        if (
          !quick ||
          !jump ||
          !interact ||
          buttons.length !== 3 ||
          ![quick, jump, interact].every((part) => buttons.includes(part))
        )
          return fail('arc', 'expected quick, jump and interact')
        const slot = rect(quick),
          leap = rect(jump)
        if (
          slot.width !== 44 ||
          slot.height !== 44 ||
          leap.width !== 56 ||
          leap.height !== 56 ||
          rect(interact).height < (box.height <= 420 ? 48 : 52)
        )
          fail('arc', 'control size')
        for (const control of controls) {
          if (control === quick) continue
          const other = rect(control)
          const gap = Math.hypot(
            Math.max(0, slot.left - other.right, other.left - slot.right),
            Math.max(0, slot.top - other.bottom, other.top - slot.bottom),
          )
          if (gap < (control === jump ? 14 : 12)) fail('arc-gap', name(control) + ' ' + gap)
        }
      }
      if (hud && !menu) {
        playfield(hud)
        stats(hud)
        arc(hud)
      }

      let hudHits = 0
      if (menu) {
        const primary = all('[data-tone=primary]', menu)
        if (primary.length !== 1) fail('primary', String(primary.length))
        const groups = parts('actions', menu)
        if (groups.length !== 1 || (primary[0] && !groups[0]?.contains(primary[0])))
          fail('actions', String(groups.length))
        for (const part of all('[data-part]', menu)) {
          let depth = 0
          for (let parent = part.parentElement; parent && parent !== menu; parent = parent.parentElement) {
            const style = getComputedStyle(parent)
            const token = style.getPropertyValue('--frame').trim()
            const border = ['top', 'bottom', 'left', 'right'].every(
              (side) => parseFloat(style.getPropertyValue('border-' + side + '-width')) > 0,
            )
            if ((token && token !== 'none') || border || style.boxShadow.includes('inset')) depth++
          }
          if (depth > 1) fail('frame-depth', name(part))
        }
        for (let x = 0; x < 24; x++)
          for (let y = 0; y < 24; y++) {
            const hit = document.elementFromPoint(
              box.left + ((x + 0.5) * box.width) / 24,
              box.top + ((y + 0.5) * box.height) / 24,
            )
            if (hit?.closest('[data-part=hud]')) hudHits++
          }
        if (hudHits) fail('hud-bleed', String(hudHits))
      }
      return { findings, ellipsis, hudHits }
    },
    { frame: viewportName, size: viewports[viewportName], safe: zeroInsets ? insets.desk : insets[viewportName] },
  )
  const menus = await page.locator('[data-part=menu]:visible').all()
  for (const tree of await Promise.all(menus.map((menu) => menu.ariaSnapshotJSON())))
    report.findings.push(...duplicateLabels(tree))
  return report
}

export function lintStyles(page: Page, sheets: { themes: string; layout: string; gamefeel: string }) {
  return page.evaluate(({ themes, layout, gamefeel }) => {
    function rules(css: string) {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      const styles: { selectorText: string; style: CSSStyleDeclaration }[] = []
      function visit(list: CSSRuleList) {
        for (const rule of list) {
          if ('style' in rule && rule.style instanceof CSSStyleDeclaration)
            styles.push({ selectorText: rule instanceof CSSStyleRule ? rule.selectorText : '', style: rule.style })
          if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) visit(rule.cssRules)
        }
      }
      visit(sheet.cssRules)
      return styles
    }
    const reserved = new Set([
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
    ])
    for (const rule of rules(layout)) for (const property of rule.style) reserved.add(property)
    const tokens: string[] = []
    for (const rule of rules(themes))
      for (const property of rule.style)
        if (!property.startsWith('--') || /^--(font|(?:automata-)?safe-)/.test(property) || reserved.has(property))
          tokens.push(property)

    const paint: string[] = []
    const allowed =
      /^(--[\w-]+|background(-[\w-]+)?|box-shadow|outline(-[\w-]+)?|clip-path|filter|color|text-shadow|fill|stroke(-[\w-]+)?|shape-rendering)$/
    for (const rule of rules(gamefeel)) {
      const pseudo =
        rule.selectorText.split(',').every((selector) => /::(before|after)$/.test(selector.trim())) &&
        rule.style.position === 'absolute'
      for (const property of rule.style) {
        if (allowed.test(property)) continue
        if (
          pseudo &&
          /^(content|position|inset|top|right|bottom|left|width|height|padding(-\w+)?|border(-\w+)*-radius|pointer-events|rotate|opacity|animation(-[\w-]+)?)$/.test(
            property,
          )
        )
          continue
        paint.push(property)
      }
    }
    return { tokens, paint }
  }, sheets)
}
