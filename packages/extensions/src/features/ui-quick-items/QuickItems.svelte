<script lang="ts">
  import { getHost, type Show } from '@automataframework/shell/kit'
  import type { Item } from '../items/items.ts'
  let { rows, show, index }: { rows: { item: Item; count: number }[]; show: Show; index: number } = $props()
  const { game, t, drawnTick, settings, touchShown, touchDrawn, assetUrl } = getHost()
  const value = $derived(JSON.stringify(rows.map((row) => [row.item.id, row.count])))
  const share = $derived(game.badgeShare(value, $drawnTick, $settings.motion, $settings.hudMode, show))
  const row = $derived(rows[index] ?? rows[0])
  const stick = $derived($touchDrawn.find((control) => control.kind === 'stick')?.place)
  const reach = $derived((stick?.size ?? 1) * 52 + 40)
</script>

{#if $touchShown}
  <button
    data-quick
    aria-label={$t('quickItems')}
    onclick={game.wheel.tap}
    style:--home={(stick?.across ?? 76) + 'px'}
    style:--up={(stick?.up ?? 76) + 'px'}
    style:--reach={reach + 'px'}
    class:right={stick?.from === 'right'}
  >
    {#if row}<img src={assetUrl(row.item.icon)} alt="" width="26" height="26" />{:else}○{/if}
    {#if share > 0}<b style:opacity={share}>×{row?.count ?? 0}</b>{/if}
  </button>
{/if}

<style>
  button {
    position: absolute;
    left: calc(var(--home) - 26px);
    bottom: calc(var(--up) + var(--reach) - 26px);
    background: #141b22;
    color: white;
    border-radius: 50%;
    outline: 3px double white;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    pointer-events: auto;
  }
  .right {
    left: auto;
    right: calc(var(--home) - 26px);
  }
  @container (height<=260px) {
    button {
      left: calc(var(--home) + var(--reach) - 26px);
      bottom: calc(var(--up) - 26px);
    }
    .right {
      right: calc(var(--home) + var(--reach) - 26px);
    }
  }
  b {
    position: absolute;
    left: -5px;
    top: -5px;
    background: white;
    color: #131a22;
    border: 2px solid;
    padding: 0 4px;
    font-size: 14px;
    border-radius: 12px;
  }
</style>
