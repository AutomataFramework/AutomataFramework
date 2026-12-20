<script lang="ts">
  import { getHost, type Show } from '@automataframework/shell/kit'
  let { rows, show }: { rows: { item: { id: string }; count: number }[]; show: Show } = $props()
  const { game, t, drawnTick, settings, touchShown } = getHost()
  const { wheel } = game
  const value = $derived(JSON.stringify(rows.map((row) => [row.item.id, row.count])))
  const share = $derived(game.badgeShare(value, $drawnTick, $settings.motion, show))
</script>

{#if $touchShown}
  <button data-quick aria-label={$t('quickItems')} onclick={wheel.tap}
    ><svg
      aria-hidden="true"
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      ><circle cx="14" cy="14" r="11" stroke-dasharray="14 3.28" /><circle cx="14" cy="14" r="4" /></svg
    >
    {#if share > 0}<b style:opacity={share}>{rows.length}</b>{/if}
  </button>
{/if}

<style>
  button {
    position: absolute;
    background: var(--page);
    color: var(--words);
    border-radius: 50%;
    outline: 2px solid currentColor;
    display: grid;
    place-items: center;
  }
  button {
    left: 16px;
    bottom: 152px;
    width: 46px;
    height: 46px;
    pointer-events: auto;
    font-size: 26px;
  }
  @container (height <= 260px) {
    button {
      left: 118px;
      bottom: 16px;
    }
  }
  b {
    position: absolute;
    right: -5px;
    top: -5px;
    background: var(--words);
    color: var(--page);
    padding: 2px 5px;
    font-size: 14px;
    border-radius: 12px;
  }
</style>
