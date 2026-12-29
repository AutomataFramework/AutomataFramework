<script lang="ts">
  import { filmed } from '../../film-layer/paint.ts'
  import type { ShownFrame } from '../../frames/shown.ts'
  import { untrack } from 'svelte'
  import type { Feedback, SimulationHost } from '@automataframework/core'
  import type { Events } from '../../events/bus.ts'
  import type { Settings } from '../../settings/settings.ts'
  import { createFeelDisplay } from './feel.ts'

  let {
    shown,
    events,
    picture,
    settings,
    hints,
    playing,
    overMenu,
  }: {
    shown: ShownFrame | undefined
    events: Events
    picture(): HTMLElement
    settings: Settings
    hints: { own: SimulationHost; shakesItself?(): boolean; tick(): number; view(): { scale: number } }
    playing: boolean
    overMenu: boolean
  } = $props()
  const tint = 'radial-gradient(ellipse at 50% 55%, rgba(0,0,0,.38) 38%, color-mix(in srgb, var(--bad) 62%, #000) 118%)'
  function edges({ top, right, bottom, left }: ReturnType<typeof feel.frame>['sides']) {
    return [top, right, bottom, left]
      .map((weight) => 'color-mix(in srgb, #d1242f ' + weight * 100 + '%, transparent)')
      .join(' ')
  }
  let feel = untrack(() => createFeelDisplay(hints.own))
  let frame = $state<ReturnType<typeof feel.frame>>()

  $effect(() => {
    if (!playing) return
    const clock = shown?.clock
    const now = clock?.now ?? (() => performance.now())
    const release = shown?.holds(() => feel.held())
    let pending = 0
    function draw() {
      const next = feel.frame(now(), hints.tick(), settings, hints.shakesItself?.(), picture(), hints.view().scale)
      frame = next
      picture().style.translate = next.translate
      picture().style.scale = next.scale
      pending = next.running && !clock?.filming() ? requestAnimationFrame(draw) : 0
    }
    function receive(items: Feedback[]) {
      feel.add(items, now(), hints.tick(), hints.shakesItself?.())
      cancelAnimationFrame(pending)
      draw()
    }
    const stop = shown?.drawnTick.listen(() => {
      if (clock?.filming()) draw()
    })
    untrack(draw)
    events.on('feedback', receive)
    return () => {
      release?.()
      stop?.()
      feel = createFeelDisplay(hints.own)
      events.off('feedback', receive)
      cancelAnimationFrame(pending)
      picture().style.translate = ''
      picture().style.scale = ''
    }
  })
</script>

{#if playing && frame?.flash}
  <div
    use:filmed
    class:hit-edge={!!settings.contrast}
    class="hit-flash absolute inset-0 pointer-events-none"
    style:z-index={overMenu ? 3 : -1}
    style:opacity={frame.flash}
    style:border="{frame.band}px solid"
    style:border-color={edges(frame.sides)}
  ></div>
{/if}
{#if playing && frame?.dark}
  <div use:filmed class="hit-dark absolute inset-0 -z-1" style:opacity={frame.dark} style:background={tint}></div>
{/if}
