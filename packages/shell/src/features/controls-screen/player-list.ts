import { scrollBar } from '../scroll-bar/scroll-bar.ts'
import * as ui from '../theme/classes.ts'

export function playerList(list: HTMLElement) {
  let heading: Element | null = null
  let height = 0
  let mask = ''
  return scrollBar(list, () => {
    const expanded = list.querySelector('[aria-expanded=true]')
    const top = list.getBoundingClientRect().top
    const overflow = list.scrollHeight - list.clientHeight
    if (overflow <= 0) list.scrollTop = 0
    else if (expanded && (expanded !== heading || height !== list.clientHeight)) {
      // Measure the heading in its natural position, before it sticks to the top.
      list.scrollTop = 0
      list.scrollTop = expanded.getBoundingClientRect().top - top - 4
    }
    heading = expanded
    height = list.clientHeight

    const more = overflow - list.scrollTop > 1
    const first = Array.from(list.children).find((row) => row.getBoundingClientRect().bottom > top)
    const above = list.scrollTop > 1 && first && first.getBoundingClientRect().top < top
    const next = above ? (more ? ui.fadesBoth : ui.fadesAbove) : more ? ui.fades : ''
    if (mask === next) return
    if (mask) list.classList.remove(...mask.split(' '))
    if (next) list.classList.add(...next.split(' '))
    mask = next
  })
}
