<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Popup } from '../dialogs/notices.ts'
  import { shortBoxHeight } from '../touch-layout/arcs.ts'
  import { defaultNoticePriority, placeNotice, priority } from '../dialogs/room.ts'
  let { showing }: { showing: boolean } = $props()
  const { parts, t, hints, events } = getContext<Host>('host')
  const { popups, playerPosition, ring: currentRing } = parts
  const queue = $derived(
    $popups.filter((item) => item.count !== undefined).toSorted((a, b) => priority(a.word) - priority(b.word)),
  )
  function words(item: Popup) {
    const fills = Object.fromEntries(Object.entries(item.fills ?? {}).map(([key, value]) => [key, $t(value)]))
    const name = $t(item.word, fills)
    return item.count === 1 ? name : $t('noticeCount', { words: name, count: item.count })
  }
  let width = $state(0),
    height = $state(0)
  const visible = $derived(queue.slice(0, height <= shortBoxHeight ? 1 : 3))
  function place(node: HTMLElement) {
    const stage = node.parentElement!
    const layer = stage.parentElement!

    const spoken = new Map<number, string>()
    function draw() {
      const at = stage.getBoundingClientRect()
      const controls: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>[] = Array.from(
        layer.querySelectorAll('button,.tip-prompt[data-placed],.hud .chip,.popups .popup,.replay-bar'),
        (one) => one.getBoundingClientRect(),
      )
      const point = $playerPosition
      const { x, y, visible: onPage } = point ? hints.toPage(point) : { x: 0, y: 0, visible: false }
      const player = onPage ? { left: x - 22, right: x + 22, top: y - 22, bottom: y + 22 } : undefined
      const short = at.height <= shortBoxHeight
      let blocked = false
      const heard: string[] = []
      const ring = $currentRing
      let layout: 'full' | 'unguided' | 'small' = 'full'
      for (const id of spoken.keys()) if (!queue.some((item) => item.id === id)) spoken.delete(id)
      for (const [index, item] of queue.entries()) {
        const row = node.children[index] as HTMLElement | undefined
        if (!row || blocked || !showing) {
          parts.timing(
            item.id,
            showing && index > 0 && priority(item.word) === defaultNoticePriority ? 'behind' : 'blocked',
          )
          if (row) row.hidden = true
          continue
        }
        row.hidden = false
        const spot = placeNotice(
          at,
          controls,
          player,
          index === 0 ? ring : undefined,
          short && !!item.icon && priority(item.word) === defaultNoticePriority,
          (form) => {
            row.classList.toggle('compact', form === 'compact')
            row.style.maxWidth = (form === 'wrapped' ? Math.max(1, width / 2 - 38) : width - 16) + 'px'
            return row.getBoundingClientRect()
          },
        )
        if (index === 0 && ring) {
          layout = spot?.layout ?? 'full'
          controls.push(...(ring[layout] ?? ring.full))
        }
        blocked = !spot
        parts.timing(item.id, spot ? 'show' : 'blocked')
        row.hidden = !spot
        if (!spot) continue
        row.style.left = spot.x - at.left + 'px'
        row.style.top = spot.y - at.top + 'px'
        controls.push(row.getBoundingClientRect())
        const name = words(item)
        if (spoken.get(item.id) !== name) heard.push(name)
        spoken.set(item.id, name)
      }
      ring?.draw(layout)
      if (heard.length) events.emit('say', { words: heard.join(' '), kind: 'game' })
    }
    $effect(draw)
    const resized = new ResizeObserver(draw)
    resized.observe(stage)
    const moved = new MutationObserver((records) => {
      if (records.some((record) => !stage.contains(record.target))) draw()
    })
    moved.observe(layer, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    return () => {
      resized.disconnect()
      moved.disconnect()
      parts.ring.get()?.draw('full')
    }
  }
</script>

{#if queue.length}
  <div class="lane absolute pointer-events-none" bind:clientWidth={width} bind:clientHeight={height}>
    <div role="status" {@attach place}>
      {#each visible as item (item.id)}
        <div hidden class="message" data-notice={item.word} aria-label={words(item)}>
          {#if item.icon}<span aria-hidden="true">{item.icon === 'coin' ? '◉' : item.icon === 'star' ? '★' : '◆'}</span
            >{/if}
          <span class="name">{words(item)}</span><span class="amount" aria-hidden="true">×{item.count}</span>
        </div>
      {/each}
    </div>
  </div>
{/if}

<style>
  .lane {
    inset: var(--safe-top, 0px) var(--safe-right, 0px) var(--safe-bottom, 0px) var(--safe-left, 0px);
  }
  .message:not([hidden]) {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 8px;
    width: max-content;
    padding: 3px 8px;
    color: white;
    background: #101722;
    border: 2px solid white;
    border-radius: 8px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .message:not(.compact) .amount,
  .message:global(.compact) .name {
    display: none;
  }
</style>
