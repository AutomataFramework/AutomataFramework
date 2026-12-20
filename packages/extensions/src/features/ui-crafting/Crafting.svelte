<script lang="ts">
  import { dock } from '../ui-whole-rows/dock.ts'
  import { getHost, type ScreenProps } from '@automataframework/shell/kit'
  import { itemCountOf } from '@automataframework/core'
  import { itemOf, type ItemsFile } from '../items/items.ts'
  import type { RecipesFile } from '../trade/schema.ts'
  import Rows from '../ui-whole-rows/Rows.svelte'
  let { screen, short = false, bar }: ScreenProps = $props()
  const { game, t, assetUrl, drawnTick, access } = getHost()
  const file = $derived(game.file('recipes', screen.id) as RecipesFile)
  const items = $derived(game.file('items', file.items) as ItemsFile)
  let revision = $state(0)
  const rows = $derived.by(() => {
    void revision
    void $drawnTick
    const memory = game.memory(screen.player)
    return file.recipes
      .map(({ id, makes, from }) => {
        const product = itemOf(items, makes.item)!
        const parts = from.map(({ item, count }) => ({
          part: itemOf(items, item)!,
          count,
          held: itemCountOf(memory, item),
        }))
        const missing = parts.find(({ held, count }) => held < count)
        const spent = from.find(({ item }) => item === makes.item)?.count ?? 0
        const reason = missing
          ? $t('notEnough', { name: $t(missing.part.name) })
          : itemCountOf(memory, makes.item) + makes.count - spent > product.stack
            ? $t('noRoom')
            : ''
        return { id, product, amount: makes.count, parts, reason }
      })
      .toSorted((left, right) => Number(!!left.reason) - Number(!!right.reason))
  })
</script>

<div data-pack class:short>
  {#if bar}<strong use:dock={bar}
      ><svg
        aria-hidden="true"
        style="display:inline-block"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"><path d="M5 9H19V21H5ZM8 9V6A4 4 0 0 1 16 6V9M9 14H15" /></svg
      >
      {$t(file.name)}</strong
    >{/if}
  <Rows {short} count={rows.length}>
    {#each rows as { id, product, amount, parts, reason } (id)}
      <button
        aria-disabled={!!reason}
        onfocus={() => {
          if (reason) access.say(reason)
        }}
        onclick={() => {
          if (reason) return
          game.command('recipes.craft', { recipes: file.id, recipe: id }, screen.player)
          revision++
        }}
      >
        <span>
          <img src={assetUrl(product.icon)} width="26" alt="" />
          <strong>{$t(product.name)}{amount > 1 ? ' ×' + amount : ''}</strong>
          {#if !short || !reason}<b>{$t('craft')}</b>{/if}
          <span class="parts">
            {#each parts as { part, count, held } (part.id)}
              <small class:missing={held < count}
                ><img src={assetUrl(part.icon)} width="20" alt={$t(part.name)} />{$t('haveOf', {
                  have: held,
                  need: count,
                })}
                {held < count ? '✕' : '✓'}</small
              >
            {/each}
          </span>
          {#if reason}<small>ⓘ {reason}</small>{/if}
        </span>
      </button>
    {/each}
  </Rows>
</div>

<style>
  [data-pack] {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 0 6px;
  }
  .parts,
  .parts small {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .parts {
    flex-wrap: wrap;
    flex-basis: 100%;
  }
  .parts small {
    padding: 4px 6px;
    background: var(--page);
    color: var(--words);
    border-radius: 6px;
    white-space: nowrap;
  }
  .missing {
    border: 1px dashed;
  }
  .short .parts {
    flex-basis: auto;
  }
  .short b {
    order: 1;
  }
</style>
