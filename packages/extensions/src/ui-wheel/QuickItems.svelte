<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import { getHost, type Show } from '@automataframework/shell/kit'
  import type { Item } from '../items/items.ts'

  let { rows, show, index }: { rows: { item: Item; count: number }[]; show: Show; index: number } = $props()
  const { game, t, drawnTick, settings, assetUrl } = getHost()
  const slot = getContext<(content: Snippet) => () => void>('automata-quick')
  const value = $derived(JSON.stringify(rows.map((row) => [row.item.id, row.count])))
  const share = $derived(game.badgeShare(value, $drawnTick, $settings.motion, $settings.hudMode, show))
  const row = $derived(rows[index] ?? rows[0])
  const available = $derived(!!row)
  $effect(() => (available ? slot(quick) : undefined))
</script>

{#snippet quick()}
  {#if row}
    <button data-quick data-part="quick" data-film="out" aria-label={$t('quickItems')} onclick={game.wheel.tap}>
      <img src={assetUrl(row.item.icon)} alt="" width="22" height="22" />
      {#if share > 0}<b style:opacity={share}>×{row.count}</b>{/if}
    </button>
  {/if}
{/snippet}
