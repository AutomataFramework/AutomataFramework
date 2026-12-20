<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { insetFocus } from '../theme/classes.ts'
  const host = getContext<Host>('host')
  const { game, t } = host
  const room = host.online?.room
  function show() {
    const file = game.select()
    if (file) game.show({ type: 'select', id: file.id, player: $room?.place ?? 0 })
  }
</script>

<div class="select-pair chip" data-film="out">
  <button class={insetFocus} aria-label={$t('selectMenu')} onclick={show}>
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"
      ><path d="M1 1h8v8H1zM11 1h8v8h-8zM1 11h8v8H1zM11 11h8v8h-8z" /></svg
    >
  </button>
  <button class="pausebtn {insetFocus}" aria-label={$t('pause')} onclick={() => host.send('pause')}
    ><i></i><i></i></button
  >
</div>

<style>
  .select-pair.chip {
    position: absolute;
    right: 8px;
    top: 8px;
    gap: 1px;
    padding: 0;
    min-height: 0;
    pointer-events: auto;
    background: currentColor;
    border-radius: 10px;
    outline: 1px solid currentColor;
    overflow: hidden;
  }
  .select-pair button {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--page);
    width: 44px;
    height: 44px;
  }
  @container (height > 260px) {
    .select-pair.chip {
      gap: 8px;
      background: transparent;
      outline: none;
      overflow: visible;
    }
    .select-pair button {
      border-radius: 10px;
      outline: 1px solid currentColor;
    }
  }
  @container (height <= 260px) {
    :global(.hud:has(.select-pair) .slot.top-left) {
      left: 8px;
      top: 8px;
      max-width: calc(100% - 113px);
      flex-wrap: wrap;
    }
  }
</style>
