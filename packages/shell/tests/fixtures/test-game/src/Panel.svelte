<script lang="ts">
  import { getHost, type TabProps, type ScreenProps } from '@automataframework/shell/kit'
  let props: TabProps | ScreenProps = $props()
  const { game } = getHost()
  const { depth } = game
</script>

{#if 'tab' in props}
  {#each { length: 20 } as _, index (index)}
    <button disabled={$depth === 2} onclick={game.card}
      >{index ? 'Route ' + (index + 1) : 'Routes ' + String(props.tab['id'])}</button
    >
  {/each}
  {#if $depth === 2}<div role="dialog" tabindex="-1">Route details</div>{/if}
{:else}
  <p>Atlas {props.screen.id}</p>
{/if}

<style>
  button {
    display: block;
    width: 100%;
    text-align: left;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
  }
  button:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 3px;
  }
  div {
    position: absolute;
    inset: 0;
    padding: 10px 12px;
    background: var(--page);
  }
</style>
