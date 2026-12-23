<script lang="ts">
  import { getContext, untrack, type Snippet } from 'svelte'
  import { fade } from 'svelte/transition'
  import { shape } from '../../theme/shape.ts'
  import type { Hud } from '../../formats/screen-schemas.ts'
  import type { Host } from '../../host/host.ts'

  let {
    item,
    share,
    name,
    children,
  }: {
    item: Hud['items'][number] | undefined
    share: number
    name: string
    children: Snippet
  } = $props()
  const { settings, t, events, look, changedBars, film } = getContext<Host>('host')
  const clock = film.shown?.clock
  const level = $derived(share > 0.5 ? 'good' : share > 0.25 ? 'warn' : 'bad')
  const { saving } = film
  const duration = $derived($saving || $settings.motion ? 0 : 200)
  let visible = $state(false)
  let announcement = $state('')
  let previous: number | undefined
  const filming = $derived(!!$saving)
  let wasFilming = false
  let expires = 0
  let remaining = 0
  $effect(() => {
    const before = previous
    previous = share
    const hide = () => {
      visible = false
      announcement = ''
    }
    if (wasFilming !== filming) {
      wasFilming = filming
      if (filming) {
        remaining = untrack(() => visible) ? Math.max(0, expires - performance.now()) : 0
        return hide()
      }
      visible = remaining > 0
      if (remaining <= 0 || share <= 0.25) return
      expires = performance.now() + remaining
      const timer = setTimeout(hide, remaining)
      return () => clearTimeout(timer)
    }
    if (before === undefined) {
      visible = !!item && changedBars.has(item) && share <= 0.25
      return
    }
    if (item) changedBars.add(item)
    if (!untrack(() => visible) || (before > 0.25 && share <= 0.25)) {
      announcement = untrack(() => $t('barAt', { name, percent: Math.round(share * 100) }))
      events.emit('say', { words: announcement, kind: 'game' })
    }
    visible = true
    expires = Infinity
    if (share <= 0.25) return
    const delay = 2000 - untrack(() => duration)
    if (!filming) expires = performance.now() + delay
    if (clock) return clock.wait(delay, hide)
    const timer = setTimeout(hide, delay)
    return () => clearTimeout(timer)
  })
</script>

<span class="sr-only" role="status">{announcement}</span>
{#if visible}
  <span
    class="chip temporary {level}"
    style:--signal="var(--{level})"
    role="meter"
    aria-label={name}
    aria-valuenow={share}
    aria-valuemin="0"
    aria-valuemax="1"
    use:shape={{ corner: look.corners.small }}
    transition:fade={{ duration }}
  >
    {@render children()}
    <svg width="1.05em" height="1.05em" viewBox="0 0 24 24" fill="var(--signal)" aria-hidden="true">
      {#if level === 'good'}
        <path d="M12 20.5s-8-4.9-8-10.6A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8 2.6c0 5.7-8 10.6-8 10.6z" />
      {:else}
        {@const ink = level === 'bad' ? 'var(--page)' : 'var(--signal)'}
        <path
          d={level === 'bad' ? 'M12 2.5 22.5 20.8H1.5z' : 'M12 3 22 20.5H2z'}
          fill={level === 'bad' ? 'var(--signal)' : 'none'}
          stroke="var(--signal)"
          stroke-width={level === 'bad' ? 1.5 : 2.6}
          stroke-linejoin="round"
        />
        <path d="M12 9.5v5" stroke={ink} stroke-width="2.6" stroke-linecap="round" />
        <circle cx="12" cy="17.6" r="1.5" fill={ink} />
      {/if}
    </svg>
    <span class="bar relative">
      <i style:width="{share * 100}%"></i>
      {#each [0.25, 0.5] as cut}
        <b class:empty={share < cut} style:left="{cut * 100}%"></b>
      {/each}
    </span>
  </span>
{/if}
