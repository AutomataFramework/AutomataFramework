/** Put screen controls before Close while keeping their component's lifetime. */
export function dock(node: HTMLElement, bar: HTMLElement) {
  bar.lastElementChild?.before(node)
  return { destroy: () => node.remove() }
}
