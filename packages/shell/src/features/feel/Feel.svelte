<script lang="ts">
  import { untrack } from 'svelte'
  import type { Feedback } from '@automataframework/core'
  import type { Events } from '../bus/bus.ts'
  import type { Settings } from '../settings/settings.ts'
  import { createFeel } from './feel.ts'

  let {
    events,
    picture,
    settings,
    hints,
    playing,
  }: {
    events: Events
    picture: HTMLElement
    settings: Settings
    hints: { tick(): number; view(): { scale: number } }
    playing: boolean
  } = $props()
  const tint = 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,.38) 38%, color-mix(in srgb, var(--bad) 62%, #000) 118%)'
  const feel = createFeel()
  let frame = $state<ReturnType<typeof feel.frame>>()

  $effect(() => {
    if (!playing) return
    let pending = 0
    function draw() {
      const next = feel.frame(performance.now(), hints.tick(), settings)
      frame = next
      const { x, y } = next
      const scale = x || y ? hints.view().scale : 0
      picture.style.translate = scale ? `${x * scale}px ${y * scale}px` : ''
      pending = next.running ? requestAnimationFrame(draw) : 0
    }
    function receive(items: Feedback[]) {
      feel.add(items, performance.now())
      cancelAnimationFrame(pending)
      draw()
    }
    untrack(draw)
    events.on('feedback', receive)
    return () => {
      events.off('feedback', receive)
      cancelAnimationFrame(pending)
      picture.style.translate = ''
    }
  })
</script>

{#if playing && frame?.flash}
  <div
    class="hit-flash absolute inset-0 -z-1"
    style:opacity={frame.flash}
    style:box-shadow="inset 0 0 16cqmin 5.6cqmin var(--bad)"
  ></div>
  {#if settings.contrast}
    <div
      class="hit-edge absolute inset-0 -z-1"
      style:opacity={frame.edge}
      style:border="{frame.band}px solid var(--bad)"
      style:box-shadow="inset 0 0 0 2px {settings.contrast === 2 ? '#000' : '#fff'}"
    ></div>
  {/if}
{/if}
{#if playing && frame?.dark}
  <div class="hit-dark absolute inset-0 -z-1" style:opacity={frame.dark} style:background={tint}></div>
{/if}
