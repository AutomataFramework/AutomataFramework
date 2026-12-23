<script lang="ts">
  import { getHost } from '@automataframework/shell/kit'
  import { foundThings, type FoundFile, type FoundThing } from '../journal/entry.ts'
  let { id, player }: { id: string; player: number } = $props()
  const { game, t } = getHost()
  const { depth } = game
  const file = $derived(game.file('found', id) as FoundFile)
  const seen = $derived(foundThings(file, game.memory(player)))
  let detail = $state<FoundThing>()
</script>

<div inert={$depth > 1}>
  {#each file.groups as group}
    {@const items = seen.filter((item) => item.group === group.id)}
    {#if items.length}
      <h2>
        {$t(group.label)}
        {#if file.counts}<small
            >{$t('foundProgress', {
              at: items.length,
              count: file.things.filter((item) => item.group === group.id).length,
            })}</small
          >{/if}
      </h2>
      {#each items as item}
        <button
          class="entry"
          onclick={() => {
            detail = item
            game.card()
          }}
        >
          <span aria-hidden="true">{item.icon}</span>{$t(item.name)}<span aria-hidden="true">›</span>
        </button>
      {/each}
    {/if}
  {/each}
  {#if !seen.length}{$t('foundNone')}{/if}
</div>
{#if detail && $depth > 1}
  <div role="dialog" aria-label={$t(detail.name)} tabindex="-1">
    <strong>{detail.icon} {$t(detail.name)}</strong>
    {#if detail.says}<p>{$t(detail.says)}</p>{/if}
  </div>
{/if}

<style>
  .entry:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  span:last-child {
    margin-left: auto;
  }
  [role='dialog'] {
    position: absolute;
    inset: auto 0 0;
    padding: 12px;
    max-height: 100%;
    overflow: auto;
    border: 2px solid var(--line);
    border-radius: 10px;
    background: var(--page);
  }
  @container (max-height:260px) {
    [role='dialog'] {
      top: 0;
    }
  }
  p {
    margin: 6px 0 0;
  }
</style>
