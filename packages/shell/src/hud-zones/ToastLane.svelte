<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Popup } from '../dialogs/notices.ts'
  import { shortBoxHeight } from '../touch-layout/arcs.ts'
  import { defaultNoticePriority, priority } from '../dialogs/room.ts'
  import { playerBox, freeLane } from '../feedback/lanes.ts'
  let { showing }: { showing: boolean } = $props()
  const host = getContext<Host>('host')
  const { parts, t, events } = host
  const { popups, ring: currentRing } = parts
  const queue = $derived(
    $popups.filter((item) => item.count !== undefined).toSorted((a, b) => priority(a.word) - priority(b.word)),
  )
  function words(item: Popup) {
    const fills = Object.fromEntries(Object.entries(item.fills ?? {}).map(([key, value]) => [key, $t(value)]))
    const name = $t(item.word, fills)
    return item.count === 1 ? name : $t('noticeCount', { words: name, count: item.count })
  }
  let height = $state(0)
  const visible = $derived(queue.slice(0, height <= shortBoxHeight ? 1 : 3))
  function place(node: HTMLElement) {
    const stage = node.parentElement!
    const layer = node.closest('.layer')!
    const spoken = new Map<number, string>()
    function draw() {
      const player = playerBox(host)
      const controls = Array.from(
        layer.querySelectorAll(
          'button,.tip-prompt[data-placed],.hud .chip,[data-part=stats],[data-part=objective],.popups .popup,.replay-bar',
        ),
        (one) => one.getBoundingClientRect(),
      ).filter((box) => box.width && box.height)
      if (player) controls.push(player)
      const ring = $currentRing
      const heard: string[] = []
      let blocked = !showing
      for (const id of spoken.keys()) if (!queue.some((item) => item.id === id)) spoken.delete(id)
      for (const [index, item] of queue.entries()) {
        const row = node.children[index] as HTMLElement | undefined
        if (!row || blocked) {
          parts.timing(
            item.id,
            showing && index > 0 && priority(item.word) === defaultNoticePriority ? 'behind' : 'blocked',
          )
          if (row) row.hidden = true
          continue
        }
        row.hidden = false
        row.style.maxInlineSize = row.style.translate = ''
        const rect = row.getBoundingClientRect()
        const bounds = node.getBoundingClientRect()
        const lane = { left: bounds.left, right: bounds.right, top: rect.top, bottom: rect.bottom }
        const spot = freeLane(lane, rect, [...controls, ...(ring?.full ?? [])], Math.min(64, rect.width))
        blocked = !spot
        parts.timing(item.id, spot ? 'show' : 'blocked')
        row.hidden = !spot
        if (!spot) continue
        row.style.maxInlineSize = spot.width + 'px'
        row.style.translate = spot.offset + rect.left - row.getBoundingClientRect().left + 'px'
        const name = words(item)
        if (spoken.get(item.id) !== name) heard.push(name)
        spoken.set(item.id, name)
      }
      if (heard.length) events.emit('say', { words: heard.join(' '), kind: 'game' })
    }
    $effect(draw)
    const stop = parts.playerPosition.listen(draw)
    const resized = new ResizeObserver(() => {
      height = stage.clientHeight
      draw()
    })
    resized.observe(stage)
    resized.observe(node)
    const moved = new MutationObserver((records) => {
      if (
        records.some(
          ({ target }) =>
            !node.contains(target) && !(target instanceof Element && target.closest('[data-part=caption] i')),
        )
      )
        draw()
    })
    moved.observe(layer, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    moved.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] })
    return () => {
      stop()
      resized.disconnect()
      moved.disconnect()
    }
  }
</script>

{#if queue.length}
  <div class="lane" role="status" {@attach place}>
    {#each visible as item (item.id)}
      <div hidden class="message" data-part="toast" data-notice={item.word} aria-label={words(item)}>
        {#if item.icon}<span aria-hidden="true">{item.icon === 'coin' ? '◉' : item.icon === 'star' ? '★' : '◆'}</span
          >{/if}
        <span class="name">{words(item)}</span>
      </div>
    {/each}
  </div>
{/if}
