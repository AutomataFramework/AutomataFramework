<script lang="ts">
  import { getHost, type OverlayProps } from '@automataframework/shell/kit'
  let { id }: OverlayProps = $props()
  const { game, parts } = getHost()
</script>

<div>
  <button onclick={() => game.show({ type: 'select', id: 'guide', player: 0 })}>Open routes</button>
  <button onclick={() => game.show({ type: id, id: 'world', player: 0 })}>Open atlas</button>
  {#if game.select()}<button onclick={() => parts.say({ word: 'stars', icon: 'star', count: 3 })}>Collect</button>{/if}
</div>

<style>
  div {
    position: absolute;
    top: 55%;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 12px;
    white-space: nowrap;
    color: white;
  }
  button {
    min-height: 44px;
    background: #111;
    padding: 0 10px;
    border-radius: 8px;
    outline: 1px solid white;
  }
</style>
