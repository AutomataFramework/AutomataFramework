<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host } from '../host/host.ts'
  import SaveButtons from '../replay/save-buttons/SaveButtons.svelte'
  import { insetFocus } from '../theme/classes.ts'
  import type { Entry } from './zones.ts'

  let { minimap, render, replaying }: { minimap?: Entry | undefined; render: Snippet<[Entry]>; replaying: boolean } =
    $props()
  const host = getContext<Host>('host')
  const { game, t, hudShares } = host
  const { held } = game
  const room = host.online?.room
  const select = $derived(!replaying && !$held && game.select())
  let map = $state<HTMLElement>()
</script>

{#if minimap}
  <div data-part="minimap" bind:this={map} style:opacity={$hudShares[minimap.index] ?? 1}>
    {@render render(minimap)}
  </div>
{/if}
<div
  class="chip"
  data-part="system-bar"
  data-film="out"
  role={replaying ? 'toolbar' : undefined}
  aria-label={replaying ? $t('replay') : undefined}
>
  {#if replaying}<SaveButtons />{:else if minimap && !$held}
    <button
      data-part="hud-button"
      data-action="map"
      class={insetFocus}
      aria-label={$t('map')}
      onclick={() => map?.querySelector('button')?.click()}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        stroke="currentColor"
        stroke-width="1.7"
        fill="none"
        aria-hidden="true"
      >
        <path d="M1 4 7 2l6 2 6-2v14l-6 2-6-2-6 2ZM7 2v14m6-12v14" />
      </svg>
    </button>
    <i></i>
  {/if}
  {#if select}
    <button
      data-part="hud-button"
      data-action="menu"
      class={insetFocus}
      aria-label={$t('selectMenu')}
      onclick={() => game.show({ type: 'select', id: select.id, player: $room?.place ?? 0 })}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M1 1h8v8H1zM11 1h8v8h-8zM1 11h8v8H1zM11 11h8v8h-8z" />
      </svg>
    </button>
    <i></i>
  {/if}
  <button
    data-part="hud-button"
    data-action={replaying ? 'close' : 'pause'}
    class={insetFocus}
    class:cross={replaying}
    aria-label={$t(replaying ? 'close' : 'pause')}
    onclick={() => (replaying ? host.replay.command('close') : host.send('pause'))}
  >
    {#if replaying}
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2.6"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    {:else}
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M3 2h5v16H3zM12 2h5v16h-5z" />
      </svg>
    {/if}
  </button>
</div>
