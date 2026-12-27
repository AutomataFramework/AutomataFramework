import { clamp } from '@automataframework/core'

/**
 * Draw outside the list's mask, in the 10 px already reserved for its focus rings. The browser may
 * hide its own bar on touch screens. Game screens always show the thumb. Other tall lists keep the native bar.
 * @param list - Scrolling list element.
 * @param measure - Measures the list when its layout changes.
 */
export function scrollBar(list: HTMLElement, measure: (list: HTMLElement) => void) {
  const track = document.createElement('div')
  track.className = 'scroll-bar'
  track.setAttribute('aria-hidden', 'true')
  track.style.cssText = 'position:absolute;pointer-events:none;width:4px;border-radius:2px;background:var(--line)'
  const thumb = document.createElement('div')
  thumb.style.cssText = 'position:absolute;width:100%;border-radius:inherit;background:var(--words)'
  track.append(thumb)
  list.after(track)

  function check(): void {
    const height = list.clientHeight
    const custom =
      list.hasAttribute('data-whole-rows') || height <= 16 * Number.parseFloat(getComputedStyle(list).fontSize)
    list.style.scrollbarWidth = custom ? 'none' : ''
    measure(list)
    const overflow = list.scrollHeight - height
    track.hidden = !custom || height === 0 || overflow <= 1
    if (track.hidden) return
    track.style.top = `${list.offsetTop}px`
    track.style.left = `${list.offsetLeft + list.offsetWidth - 4}px`
    track.style.height = `${height}px`
    const length = (height * height) / list.scrollHeight
    thumb.style.height = `${length}px`
    thumb.style.top = `${(height - length) * clamp(list.scrollTop / overflow)}px`
  }

  // Opening a section can replace every row without resizing the list itself.
  const sizes = new ResizeObserver(check)
  function watchRows(): void {
    sizes.disconnect()
    sizes.observe(list)
    for (const child of list.children) sizes.observe(child)
    check()
  }
  const rows = new MutationObserver(watchRows)
  rows.observe(list, { childList: true })
  list.addEventListener('scroll', check)
  watchRows()
  return {
    destroy(): void {
      rows.disconnect()
      sizes.disconnect()
      list.removeEventListener('scroll', check)
      track.remove()
    },
  }
}
