import type { Page } from '@playwright/test'

type Box = Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>
type Snapshot = Record<string, Box>

export function layoutBoxes(page: Page): Promise<Snapshot> {
  return page.evaluate(async () => {
    await document.fonts.ready
    const boxes: Snapshot = {}
    const range = document.createRange()
    function visit(node: Node, path: string) {
      if (node instanceof Text) range.selectNodeContents(node)
      else if (!(node instanceof Element)) return
      const { x, y, width, height } = (node instanceof Text ? range : node).getBoundingClientRect()
      boxes[path] = { x, y, width, height }
      node.childNodes.forEach((child, index) => visit(child, path + '/' + child.nodeName + '[' + index + ']'))
    }
    visit(document.documentElement, '/HTML')
    return boxes
  })
}

function deltaMax(first: Snapshot, second: Snapshot) {
  let maximum = 0
  for (const path of new Set([...Object.keys(first), ...Object.keys(second)])) {
    const before = first[path]
    const after = second[path]
    if (!before || !after) return Infinity
    for (const key of ['x', 'y', 'width', 'height'] as const)
      maximum = Math.max(maximum, Math.abs(before[key] - after[key]))
  }
  return maximum
}

export function compareThemes({ base, modern, retro }: Record<'base' | 'modern' | 'retro', Snapshot>) {
  return {
    baseModern: deltaMax(base, modern),
    baseRetro: deltaMax(base, retro),
    modernRetro: deltaMax(modern, retro),
  }
}
