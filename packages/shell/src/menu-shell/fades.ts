function edges(node: HTMLElement) {
  const style = getComputedStyle(node)
  const horizontal = style.overflowX === 'auto' || style.overflowX === 'scroll'
  const vertical = style.overflowY === 'auto' || style.overflowY === 'scroll'
  const width = node.scrollWidth - node.clientWidth
  const left = style.direction === 'rtl' ? width + node.scrollLeft : node.scrollLeft
  return {
    l: horizontal && left > 0,
    r: horizontal && left < width,
    t: vertical && node.scrollTop > 0,
    b: vertical && node.scrollTop + node.clientHeight < node.scrollHeight,
  }
}

function update(node: HTMLElement) {
  for (const [edge, hidden] of Object.entries(edges(node))) node.classList.toggle('fade-' + edge, hidden)
}

/** Existing extension panes can become scrollable when the box changes shape. */
export function scrollFades(menu: HTMLElement) {
  const scrollers = new Set<HTMLElement>()
  function scroll(event: Event) {
    if (event.target instanceof HTMLElement && scrollers.has(event.target)) update(event.target)
  }
  const sizes = new ResizeObserver(() => scrollers.forEach(update))
  function watch() {
    sizes.disconnect()
    scrollers.clear()
    for (const node of menu.querySelectorAll('[data-scroller], .items, .items *')) {
      if (!(node instanceof HTMLElement)) continue
      if (node.hasAttribute('data-scroller') || /auto|scroll/.test(getComputedStyle(node).overflow)) scrollers.add(node)
    }
    for (const node of scrollers) {
      if (!node.hasAttribute('data-scroller')) node.dataset['scroller'] = ''
      sizes.observe(node)
      for (const child of node.children) sizes.observe(child)
    }
    scrollers.forEach(update)
  }
  const content = new MutationObserver(watch)
  content.observe(menu, { childList: true, subtree: true })
  const box = new ResizeObserver(watch)
  box.observe(menu)
  menu.addEventListener('scroll', scroll, true)
  return {
    destroy() {
      box.disconnect()
      sizes.disconnect()
      content.disconnect()
      menu.removeEventListener('scroll', scroll, true)
    },
  }
}
