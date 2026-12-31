<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host } from '../host/host.ts'
  import type { Offer } from './roles.ts'

  let { offer, touch, keycap }: { offer: Offer; touch: boolean; keycap?: Snippet | undefined } = $props()
  const { t, touchInput } = getContext<Host>('host')
  function use() {
    touchInput('use', true)
    touchInput('use', false)
  }
</script>

{#snippet words()}
  <strong>{$t(offer.verb)}</strong>
  {#if offer.target && offer.target !== offer.verb}<span>{$t(offer.target)}</span>{/if}
{/snippet}
{#if touch}
  <button data-part="interact" onclick={use}>
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <path d="M3 4h18v13h-9l-5 4v-4H3zM7 9h10m-10 4h6" />
    </svg>
    <span>{@render words()}</span>
  </button>
{:else}
  <div data-part="prompt" data-film="out"><span data-part="keycap">{@render keycap?.()}</span>{@render words()}</div>
{/if}
