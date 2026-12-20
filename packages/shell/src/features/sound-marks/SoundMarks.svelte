<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import { clamp, type Heard } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  import { shortBoxHeight } from '../touch-arcs/arcs.ts'
  import { heardSounds } from '../heard-sounds/heard.ts'
  import { layouts, type arrange } from '../ring-layout/layout.ts'
  import { ringControls, watchHits } from '../ring-room/room.ts'
  import Badge from '../sound-badge/Badge.svelte'
  const { events, parts, access, t, hints, settings } = getContext<Host>('host')
  const { playerPosition, ring } = parts
  let node: HTMLElement = $state()!,
    ruler: HTMLElement
  let layout = $state.raw<ReturnType<typeof arrange>>()
  let guide = $state(false)
  let size = $state(30)
  onMount(() => {
    const hear = heardSounds()
    let timer = 0
    function draw(items: Heard[] = []) {
      const bounds = node.getBoundingClientRect()
      const { canvas, view, scale } = hints.view()
      const point = $playerPosition ?? {
        x: view.left + (bounds.x + bounds.width / 2 - canvas.left) / scale,
        y: view.top + (bounds.y + bounds.height / 2 - canvas.top) / scale,
      }
      const x = canvas.left + (point.x - view.left) * scale,
        y = canvas.top + (point.y - view.top) * scale
      const { cues, delay } = hear(items, point, performance.now(), $t, access.say)
      clearTimeout(timer)
      if (!cues.length) {
        layout = undefined
        ring.set(undefined)
        return
      }
      timer = window.setTimeout(() => draw(), delay)
      size = Math.min(bounds.height <= shortBoxHeight ? 32 : 39, [30, 35, 39][$settings.textSize]!)
      const controls = ringControls(node)
      const radius = clamp(Math.min(bounds.width, bounds.height) / 3, 72, 124)
      const stage = {
        bounds,
        controls,
        x,
        y,
        size,
        radius,
        measure(text: string) {
          ruler.textContent = text
          return ruler.getBoundingClientRect()
        },
        more: (name: string, count: number) => $t('soundMore', { name, count }),
      }
      const { full, small } = layouts(stage, cues)
      if (!full) {
        layout = undefined
        ring.set(undefined)
        return
      }
      function show(mode: 'full' | 'unguided' | 'small') {
        guide = mode === 'full' && !!full?.guide
        layout = mode === 'small' ? small : full
      }
      show('full')
      ring.set({
        full: full.guide ? [...full.ink, full.guide] : full.ink,
        unguided: full.ink,
        ...(small && { small: small.ink }),
        draw: show,
      })
      node.style.setProperty('--x', x + 'px')
      node.style.setProperty('--y', y + 'px')
    }
    const resize = new ResizeObserver(() => draw())
    resize.observe(node)
    const unwatch = watchHits(node, () => draw())
    const stop = playerPosition.listen(() => draw())
    events.on('heard', draw)
    return () => {
      clearTimeout(timer)
      resize.disconnect()
      unwatch()
      stop()
      events.off('heard', draw)
      ring.set(undefined)
    }
  })
</script>

<div class="absolute inset-0 pointer-events-none" bind:this={node} aria-hidden="true">
  <span class="sound-name" style="visibility:hidden" bind:this={ruler}></span>
  {#if layout}
    <div
      class="ring"
      style="position:absolute;left:{-node.getBoundingClientRect().left}px;top:{-node.getBoundingClientRect().top}px"
    >
      {#if guide}<div class="guide absolute" style:width="{layout.radius * 2}px"></div>{/if}
      {#each layout.marks as mark}<Badge {mark} {size} />{/each}
      {#if layout.bar}<div class="ahead absolute" style="left:{layout.bar.left}px;top:{layout.bar.top}px"></div>{/if}
    </div>
  {/if}
</div>

<style>
  .guide {
    left: var(--x);
    top: var(--y);
    translate: -50% -50%;
    aspect-ratio: 1;
    border: 1px dashed #ffffff88;
    border-radius: 50%;
  }
  .ahead {
    width: 40px;
    height: 6px;
    background: white;
    border: 2px solid black;
    border-radius: 4px;
  }
</style>
