<script lang="ts">
  import { dock } from '../ui-whole-rows/dock.ts'
  import { getHost, type ScreenProps } from '@automataframework/shell/kit'
  import { itemCountOf } from '@automataframework/core'
  import { itemOf, type ItemsFile } from '../items/items.ts'
  import { stockLeft } from '../trade/trade.ts'
  import type { ShopFile } from '../trade/schema.ts'
  import Rows from '../ui-whole-rows/Rows.svelte'
  let { screen, short = false, bar }: ScreenProps = $props()
  const { game, t, assetUrl, drawnTick, access } = getHost()
  const shop = $derived(game.file('shop', screen.id) as ShopFile)
  const file = $derived(game.file('items', shop.items) as ItemsFile)
  const coin = $derived(itemOf(file, shop.money)!)
  let revision = $state(0),
    width = $state(0),
    selling = $state(false)
  const wide = $derived(width >= 760 && !short)
  const data = $derived.by(() => {
    void revision
    void $drawnTick
    const memory = game.memory(screen.player)
    const money = itemCountOf(memory, shop.money)
    function offers(sell: boolean) {
      return (sell ? shop.buys : shop.sells).map(({ item, price }) => {
        const product = itemOf(file, item)!
        const held = itemCountOf(memory, item)
        const stock = sell ? null : stockLeft(shop, memory, item)
        const same = item === shop.money
        const reason = sell
          ? held < 1
            ? $t('noneHeld')
            : money + price - Number(same) > coin.stack
              ? $t('noRoom')
              : ''
          : stock === 0
            ? $t('soldOut')
            : money < price
              ? $t('notEnough', { name: $t(coin.name) })
              : held - (same ? price : 0) >= product.stack
                ? $t('noRoom')
                : ''
        return { product, price, held, stock, reason }
      })
    }
    return { money, buy: offers(false), sell: offers(true) }
  })
</script>

<div data-pack class:short bind:clientWidth={width}>
  {#if bar}
    <header use:dock={bar} class:short>
      <strong
        ><svg
          aria-hidden="true"
          style="display:inline-block"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"><path d="M4 7H20L21 21H3ZM9 7V5A3 3 0 0 1 15 5V7" /></svg
        >
        {$t(shop.name)}</strong
      >
      <span aria-live="polite"
        ><img src={assetUrl(coin.icon)} width="20" alt="" />{short
          ? data.money
          : $t('youHave', { count: data.money })}</span
      >
      {#if !wide}
        <nav>
          {#each [false, true] as sell (sell)}
            <button aria-pressed={selling === sell} onclick={() => (selling = sell)}>{$t(sell ? 'sell' : 'buy')}</button
            >
          {/each}
        </nav>
      {/if}
    </header>
  {/if}
  {#each wide ? [false, true] : [selling] as sell (sell)}
    {@const rows = sell ? data.sell : data.buy}
    {@const action = $t(sell ? 'sell' : 'buy')}
    <main>
      {#if wide}<h2>{action}</h2>{/if}
      <Rows {short} count={rows.length}>
        {#each rows as { product, price, held, stock, reason } (product.id)}
          <button
            aria-disabled={!!reason}
            onfocus={() => {
              if (reason) access.say(reason)
            }}
            onclick={() => {
              if (reason) return
              game.command(sell ? 'shop.sell' : 'shop.buy', { shop: shop.id, item: product.id }, screen.player)
              revision++
            }}
          >
            <span>
              <img src={assetUrl(product.icon)} width="26" alt="" />
              <strong
                >{$t(product.name)}
                {#if sell || stock}<small
                    >{sell ? $t('youHave', { count: held }) : $t('inStock', { count: stock! })}</small
                  >{/if}
              </strong>
              <img src={assetUrl(coin.icon)} width="20" alt={$t(coin.name)} />{price}
              <b>{action}</b>
              {#if reason}<small>ⓘ {reason}</small>{/if}
            </span>
          </button>
        {/each}
      </Rows>
    </main>
  {/each}
</div>

<style>
  [data-pack],
  header,
  span,
  nav {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  [data-pack] {
    height: 100%;
    align-items: stretch;
    padding: 0 6px;
  }
  main {
    container-type: inline-size;
  }
  button > span > small {
    flex-basis: 100%;
    font-weight: normal;
    color: color-mix(in srgb, currentColor 86%, var(--button));
  }
  .short button > span > small {
    flex-basis: auto;
  }
  @container (width < 18em) {
    button > span > b {
      margin-right: auto;
    }
    button > span > strong {
      flex: 1 0 calc(100% - 8em);
    }

    button > span::before {
      content: '';
      order: 1;
      flex-basis: 100%;
      height: 0;
    }
    button > span > b,
    button > span > small {
      order: 2;
    }
  }
  main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  header {
    flex: 1;
    flex-wrap: wrap;
    min-height: 44px;
  }
  header strong {
    margin-right: auto;
  }
  header span,
  nav button {
    white-space: nowrap;
    font-weight: bold;
  }
  nav {
    flex: 1 0 100%;
  }
  .short nav {
    flex: 0 0 auto;
  }
  nav button {
    min-width: 44px;
    min-height: 44px;
    flex: 1 0 auto;
    background: var(--button);
    color: var(--button-words);
    border-radius: 7px;
    padding: 0 6px;
  }
  nav button[aria-pressed='true'] {
    background: var(--page);
    color: var(--words);
    box-shadow: inset 0 0 0 2px;
  }
  nav button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -4px;
  }
  h2 {
    margin: 0 8px;
    font-size: 1em;
    font-weight: bold;
  }
  strong small {
    font-weight: normal;
    display: block;
  }
  .short strong small {
    display: inline;
  }
  small {
    font-weight: normal;
  }
</style>
