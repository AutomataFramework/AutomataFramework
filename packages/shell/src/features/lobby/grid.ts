function vertical(active: HTMLElement | undefined, step: number) {
  const grid = active?.closest('.entry .keys')
  if (!grid || !active) return
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
  const keys = [...grid.querySelectorAll('button')]
  const index = keys.indexOf(active as HTMLButtonElement)
  const next = index + step * columns
  if (next < 0) return
  if (step > 0 && Math.floor(index / columns) === Math.floor((keys.length - 1) / columns))
    return grid.closest('.entry')?.querySelector<HTMLButtonElement>('footer button')
  return keys[next] ?? keys.at(-1)
}
export function gridMove(all: HTMLElement[], now: number, step: number, byRow: boolean) {
  return (
    (byRow ? vertical(all[now], step) : undefined) ??
    all[now < 0 ? (step > 0 ? 0 : all.length - 1) : (now + step + all.length) % all.length]
  )
}
