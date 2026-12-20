<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import { clamp, type Feedback, type Vector2D } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  const { events, settings, parts, hints, drawnTick, film } = getContext<Host>('host')
  const { playerPosition } = parts
  const now = film.shown?.clock.now ?? (() => performance.now())
  type Mark = { until: number; angle?: number; hit?: Extract<Feedback, { type: 'hit' }> }
  let marks = $state<Mark[]>([])
  let time = $state(0)
  let stage: HTMLElement
  function point(hit: Vector2D | undefined, player: Vector2D | undefined) {
    const { canvas, view, scale } = hints.view()
    const box = stage.getBoundingClientRect()
    const position = hit ?? player
    const at = position
      ? {
          x: canvas.left + (position.x - view.left) * scale - box.left,
          y: canvas.top + (position.y - view.top) * scale - box.top,
        }
      : { x: box.width / 2, y: box.height / 2 }
    return hit ? at : { x: clamp(at.x, 44, box.width - 44), y: clamp(at.y, 44, box.height - 44) }
  }
  onMount(() => {
    let timer = 0
    function draw() {
      time = now()
      marks = marks.filter((mark) => mark.until > time)
      timer = marks.length ? requestAnimationFrame(draw) : 0
    }
    function receive(lines: Feedback[]) {
      for (const line of lines) {
        if (line.type === 'hit') marks.push({ hit: line, until: now() + 300 })
        if (line.type === 'flash' && line.from2D && (line.from2D.x || line.from2D.y))
          marks.push({
            angle: (Math.atan2(line.from2D.y, line.from2D.x) * 180) / Math.PI,
            until: now() + ($settings.motion ? 650 : 850),
          })
      }
      if (!timer && marks.length) draw()
    }
    events.on('feedback', receive)
    return () => {
      events.off('feedback', receive)
      cancelAnimationFrame(timer)
    }
  })
</script>

<div class="absolute inset-0 pointer-events-none" aria-hidden="true" bind:this={stage}>
  {#each marks as mark}
    {@const at = point(mark.hit?.position2D, $playerPosition)}
    <svg
      width="88"
      height="88"
      viewBox="-44 -44 88 88"
      style:position="absolute"
      style:left="{at.x - 44}px"
      style:top="{at.y - 44}px"
      data-tick={$drawnTick}
    >
      {#if mark.hit}
        <path
          class="hit-mark"
          class:defeat={mark.hit.defeat}
          fill="#d1242f"
          stroke="white"
          stroke-width="2"
          d={mark.hit.defeat
            ? 'M0 -23 5 -9 19 -15 10 -2 23 6 8 7 9 22 0 12 -12 21 -8 7 -23 4 -10 -3 -17 -17 -4 -9Z'
            : 'M0 -13 4 -4 13 0 4 4 0 13 -4 4 -13 0 -4 -4Z'}
        />
      {:else}
        <g
          class="hit-arc"
          opacity={$settings.motion ? 1 : Math.min(1, (mark.until - time) / 200)}
          transform="rotate({mark.angle})"
          fill="none"
          stroke-linecap="round"
        >
          {#each ['#000', '#fff', '#d1242f'] as stroke, index}
            <path d="M27 -20 A34 34 0 0 1 27 20" {stroke} stroke-width={13 - index * 4} />
          {/each}
        </g>
      {/if}
    </svg>
  {/each}
</div>
