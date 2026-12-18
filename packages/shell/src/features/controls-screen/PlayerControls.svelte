<script lang="ts">
  import { getContext, tick } from 'svelte'
  import type { Host } from '../host/host.ts'
  import PlayerChip from '../player-chip/PlayerChip.svelte'
  import { deviceName, type Local } from '../local-input/local.ts'
  import ControlRows from './ControlRows.svelte'
  import Status from './Status.svelte'
  let { local }: { local: Local } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  function reveal(node: HTMLElement) {
    const observer = new ResizeObserver(() =>
      node.querySelector<HTMLElement>('button.key:focus')?.scrollIntoView({ block: 'center' }),
    )
    observer.observe(node)
    return { destroy: () => observer.disconnect() }
  }
  let open = $state(-1)
  async function toggle(index: number, button: HTMLElement) {
    open = open === index ? -1 : index
    host.capture(null)
    local.selected.set(index)
    host.reportControls(null)
    await tick()
    button.scrollIntoView({ block: 'start' })
  }
</script>

<section class="screen personal">
  <h1>{$t('controls')}</h1>
  <div class="items" use:reveal>
    {#each local.seats as seat, index (index)}
      {#if seat}
        <button
          class="item heading"
          aria-expanded={open === index}
          onclick={(event) => toggle(index, event.currentTarget)}
        >
          <PlayerChip
            player={index}
            shape={host.look.playerMarks[index] ?? 'circle'}
            label={$t('player', { number: index + 1 })}
          />
          <span>{deviceName(seat, $t)} {open === index ? '⌃' : '⌄'}</span></button
        >
        {#if open === index}
          {#if seat.keys === undefined && seat.pad === undefined}<p>{$t('hintScreenButtons')}</p>{:else}<ControlRows
            />{/if}
        {/if}
      {/if}
    {/each}
  </div>
  <Status />
  <button class="back" onclick={() => host.send('back')}>‹ {$t('back')}</button>
</section>

<style>
  .personal {
    background: var(--page);
    position: relative;
    width: min(100%, 27em);
    height: min(100%, 27em);
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) 2.3em 44px;
    padding: 1em;
    border-radius: 1em;
    gap: 0.35em;
    text-align: center;
  }
  h1 {
    font-size: 1.4em;
    font-weight: bold;
    margin: 0;
  }
  .items {
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    padding: 0.25em;
  }
  .heading,
  .heading :global(.mark) {
    display: flex;
    align-items: center;
    gap: 0.4em;
    font-weight: 700;
  }
  .heading {
    justify-content: space-between;
    min-height: max(44px, 2.7em);
    padding: 0 0.75em;
    background: var(--button);
    color: var(--button-words);
    border-radius: 0.8em;
  }
  .heading span {
    font-size: 0.85em;
  }
  .personal :global(.key) {
    padding-block: 0.3em;
    white-space: normal;
  }
  .personal :global(.item) {
    flex-shrink: 0;
  }
  @container (max-height:300px) {
    .personal {
      width: 100%;
      padding: 0.4em;
      grid-template-columns: 1fr 2fr;
      grid-template-rows: 1fr 1fr 44px;
      align-items: center;
    }
    .items {
      grid-area: 1/2/4/3;
      height: 100%;
    }
    h1 {
      font-size: 1.1em;
    }
  }
</style>
