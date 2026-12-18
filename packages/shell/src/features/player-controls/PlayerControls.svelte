<script lang="ts">
  import { getContext, tick } from 'svelte'
  import { insetFocus } from '../theme/classes.ts'
  import type { Host } from '../host/host.ts'
  import PlayerChip from '../player-chip/PlayerChip.svelte'
  import { deviceName, type Local } from '../local-input/local.ts'
  import ControlRows from '../controls-screen/ControlRows.svelte'
  import Status from '../controls-screen/Status.svelte'
  let { local }: { local: Local } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  function keepHeading(list: HTMLElement) {
    const observer = new ResizeObserver(() => {
      const heading = list.querySelector<HTMLElement>('[aria-expanded=true]')
      if (!heading) return
      list.scrollTop = 0
      list.scrollTop = heading.getBoundingClientRect().top - list.getBoundingClientRect().top - 4
    })
    observer.observe(list)
    return { destroy: () => observer.disconnect() }
  }
  let open = $state(-1)
  async function toggle(index: number, button: HTMLElement) {
    open = open === index ? -1 : index
    host.capture(null)
    local.selected.set(index)
    host.reportControls(null)
    await tick()
    const list = button.parentElement!
    list.scrollTop += button.getBoundingClientRect().top - list.getBoundingClientRect().top - 4
  }
</script>

<section class="screen personal">
  <header>
    <strong>{$t('settings')}</strong>
    <h1>{$t('controls')}</h1>
  </header>
  <div class="items" use:keepHeading>
    {#each local.seats as seat, index (index)}
      {#if seat}
        <button
          class="item heading {insetFocus}"
          data-fold={open === index ? 'open' : 'closed'}
          aria-expanded={open === index}
          onclick={(event) => toggle(index, event.currentTarget)}
        >
          <PlayerChip
            player={index}
            shape={host.look.playerMarks[index] ?? 'circle'}
            label={$t('player', { number: index + 1 })}
          />
          <span>{deviceName(seat, $t)}<i></i></span></button
        >
        {#if open === index}
          {#if seat.keys === undefined && seat.pad === undefined}<p>{$t('hintScreenButtons')}</p>{:else}<ControlRows
            />{/if}
        {/if}
      {/if}
    {/each}
  </div>
  <Status />
  <button class="back {insetFocus}" onclick={() => host.send('back')}>‹ {$t('back')}</button>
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
    overflow-anchor: none;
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
  .heading[aria-expanded='true'] {
    position: sticky;
    top: 0;
    z-index: 1;
  }
  .items {
    scroll-padding-top: max(48px, 3em);
  }
  i {
    display: inline-block;
    width: 0.55em;
    height: 0.55em;
    border: solid;
    border-width: 0 2px 2px 0;
    transform: translateY(-0.16em) rotate(45deg);
    margin-left: 0.6em;
  }
  [aria-expanded='true'] i {
    transform: translateY(0.1em) rotate(225deg);
  }
  header strong {
    font-size: 0.75em;
    color: var(--muted);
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
      font-size: min(1em, 16px);
      grid-area: 1/2/4/3;
      height: 100%;
    }
    h1 {
      font-size: 1.1em;
    }
  }
</style>
