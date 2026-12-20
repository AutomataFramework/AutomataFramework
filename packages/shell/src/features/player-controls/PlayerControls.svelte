<script lang="ts">
  import { getContext } from 'svelte'
  import { eyebrow, insetFocus } from '../theme/classes.ts'
  import type { Host } from '../host/host.ts'
  import PlayerChip from '../player-chip/PlayerChip.svelte'
  import { deviceName, type Local } from '../local-input/local.ts'
  import { playerList } from '../controls-screen/player-list.ts'
  import ControlRows from '../controls-screen/ControlRows.svelte'
  import ChangeColour from '../controls-screen/ChangeColour.svelte'
  import Status from '../controls-screen/Status.svelte'
  let { local }: { local: Local } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  let open = $state(-1)
  function toggle(index: number) {
    open = open === index ? -1 : index
    host.capture(null)
    local.selected.set(index)
    host.reportControls(null)
  }
</script>

<section class="screen personal relative text-center">
  <header>
    <strong class={eyebrow}>{$t('settings')}</strong>
    <h1>{$t('controls')}</h1>
  </header>
  <div class="items" use:playerList>
    {#each local.seats as seat, index (index)}
      {#if seat}
        <button
          class="item heading shrink-0 {insetFocus}"
          data-fold={open === index ? 'open' : 'closed'}
          aria-expanded={open === index}
          onclick={() => toggle(index)}
        >
          <PlayerChip
            player={index}
            shape={host.look.playerMarks[index] ?? 'circle'}
            label={$t('player', { number: index + 1 })}
          />
          <span class="text-[0.85em]">{deviceName(seat, $t)}<i></i></span></button
        >
        {#if open === index}
          <ChangeColour player={index} />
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
    display: grid;
    background: var(--page);
    width: min(100%, 27em);
    max-height: calc(100% - 1.4em);
    grid-template-rows: auto minmax(0, 1fr) 2.3em 44px;
    padding: 1em;
    border-radius: 1em;
    gap: 0.35em;
  }
  h1 {
    font-size: 1.4em;
    font-weight: bold;
    margin: 0;
  }
  .items {
    --fade: 2.2em;
    scroll-padding-top: max(48px, 3em);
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
  .personal :global(.key) {
    min-width: 44px;
    padding: 0.3em 0.7em;
    white-space: normal;
  }

  @container (min-width:600px) and (min-height:500px) {
    .personal {
      font-size: clamp(0.8em, 2.85cqh, 1em);
    }
  }
  @container (max-width:599px) {
    .personal {
      max-height: 94%;
      padding-inline: 0.5em;
    }
  }
  @container (max-width:599px) or (max-height:300px) {
    .personal :global(.bind) {
      padding-inline: 0.45em;
      column-gap: 0.4em;
      font-size: clamp(0.85em, 4.1cqw, 1em);
    }
  }
  @container (max-height:300px) {
    .personal :global(.key) {
      padding-inline: 0.55em;
    }
    .personal {
      width: min(100% - 16px, 46em);
      max-height: 100%;
      padding: 0.4em;
      grid-template-columns: 1fr 2fr;
      grid-template-rows: 1fr 1fr 44px;
      align-items: center;
    }
    .items {
      --fade: 1.4em;
      font-size: min(1em, 16px);
      grid-area: 1/2/4/3;
      height: 100%;
    }
    h1 {
      font-size: 1.1em;
    }
  }
</style>
