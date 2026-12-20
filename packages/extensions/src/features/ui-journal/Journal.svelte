<script lang="ts">
  import { getHost, TabStrip, ScrollBar, PositionDots, type TabProps } from '@automataframework/shell/kit'
  import Goals from '../ui-journal-goals/Goals.svelte'
  import Found from '../ui-journal-found/Found.svelte'
  import Talk from '../ui-journal-talk/Talk.svelte'
  import Tips from '../ui-journal-tips/Tips.svelte'
  let { tab, screen, narrow = false }: TabProps = $props()
  const { game, t } = getHost()
  const { depth } = game
  const available = $derived(
    (
      [
        ['goals', 'journalGoals', Goals],
        ['found', 'journalFound', Found],
        ['talk', 'journalTalk', Talk],
        ['tips', 'journalTips', Tips],
      ] as const
    ).filter(([key]) => tab[key]),
  )
  let selected = $state(0),
    count = $state(0),
    at = $state(0)
  const current = $derived(available[selected])
  function measure(list: HTMLElement) {
    const rows = [...list.querySelectorAll<HTMLElement>('.entry')]
    count = rows.length
    at = Math.max(
      0,
      rows.findLastIndex((row) => row.offsetTop <= list.scrollTop + 36),
    )
  }
</script>

<div class="journal" class:narrow>
  <div inert={$depth > 1}>
    <TabStrip
      icons={available.map(([key]) => key)}
      labels={available.map(([, label]) => $t(label))}
      words="open"
      {narrow}
      {selected}
      pick={(index) => (selected = index)}
    />
  </div>
  <div class="pages">
    {#key selected}
      <div class="lines" use:ScrollBar={measure}>
        {#if current}
          {@const Page = current[2]}
          <Page id={current[0] === 'talk' ? String(tab.id) : String(tab[current[0]])} player={screen.player} />
        {/if}
      </div>
    {/key}
    {#if narrow && $depth === 1}<PositionDots {count} selected={at} />{/if}
  </div>
</div>

<style>
  .journal,
  .pages {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    gap: 8px;
  }
  .pages {
    position: relative;
    flex: 1;
    min-width: 0;
    gap: 2px;
  }
  .lines {
    overflow: auto;
    padding: 4px 10px 4px 3px;
    flex: 1;
  }
  .narrow {
    flex-direction: row;
  }
  .narrow .lines {
    scroll-snap-type: y mandatory;
    max-height: calc(1.6em + 48px);
    padding-block: 0;
    scroll-padding-top: 1.6em;
  }
  .lines :global(.entry:not(p)) {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    padding: 6px 12px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--words) 8%, var(--page));
    margin-bottom: 6px;
    width: 100%;
    scroll-snap-align: start;
  }
  .lines :global(h2) {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.9em;
    margin: 0 0 6px;
  }
  .lines :global(h2:after) {
    content: '';
    height: 2px;
    flex: 1;
    background: var(--line);
  }
  .narrow .lines :global(.entry) {
    margin-bottom: 1.6em;
  }
</style>
