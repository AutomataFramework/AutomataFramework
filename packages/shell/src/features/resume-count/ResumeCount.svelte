<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { shape } from '../theme/shape.ts'

  let { count }: { count: ReturnType<Host['counting']['get']> } = $props()
  const { t, settings, look } = getContext<Host>('host')
  const normal = $derived($settings.motion === 0)
  let size = $state(64)
  let top = $state(0)
  function fit(node: HTMLElement) {
    function place() {
      const box = node.getBoundingClientRect()
      const em = parseFloat(getComputedStyle(node).fontSize)
      size = Math.round(clamp(0.28 * Math.min(box.width, box.height), 64, 6.5 * em))
      const chips = node.parentElement!.querySelectorAll('.hud .slot[class*="top"] .chip, .pausebtn')
      const below = Math.max(0, ...Array.from(chips, (chip) => chip.getBoundingClientRect().bottom - box.top))
      const gap = normal ? 17 : 8
      top = Math.round(clamp((box.height - size) / 2, below + gap, box.height - gap - size))
    }
    const observer = new ResizeObserver(place)
    observer.observe(node)
    place()
    return { destroy: () => observer.disconnect() }
  }
</script>

<div role="status" aria-atomic="true" class="sr-only">{count ? $t('resumeIn', { count: count.number }) : ''}</div>
{#if count}
  <div use:fit class="resume-count absolute inset-0 flex justify-center bg-[rgba(8,12,18,.35)]" aria-hidden="true">
    <div
      class="relative isolate flex items-center justify-center font-extrabold tabular-nums leading-none [&>.shape_.body]:fill-page [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.5em_1.3em_rgba(0,0,0,0.35))]"
      use:shape={{ corner: look.corners.card }}
      style:width="{size}px"
      style:height="{size}px"
      style:margin-top="{top}px"
    >
      <span
        style:font-size="{Math.round(size * 0.62)}px"
        style:scale={normal ? Math.min(1, 0.85 + count.progress * 0.6) : 1}>{count.number}</span
      >
      {#if normal}
        {@const radius = size / 2 + 6}
        <svg
          class="absolute -inset-[9px] overflow-visible"
          width={size + 18}
          height={size + 18}
          viewBox="{-radius - 3} {-radius - 3} {size + 18} {size + 18}"
          fill="none"
          stroke-width="5"
        >
          <circle r={radius} stroke="rgba(0,0,0,.4)" />
          <circle
            r={radius}
            stroke={$settings.contrast === 2 ? 'var(--primary)' : '#fff'}
            pathLength="1"
            stroke-dasharray="{count.progress} 1"
            stroke-linecap="round"
            transform="rotate(-90)"
          />
        </svg>
      {/if}
    </div>
  </div>
{/if}
