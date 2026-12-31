<script lang="ts">
  import { getContext, tick } from 'svelte'
  import type { Host, GameScreen } from '../../host/host.ts'
  import type { SelectFile } from '../../formats/game-formats.ts'
  import TabStrip from '../../selection/TabStrip.svelte'
  import MenuShell from '../../menu-shell/MenuShell.svelte'
  import PositionDots from '../../dialogs/position-dots/PositionDots.svelte'
  import PlayerChip from '../../local-input/PlayerChip.svelte'
  import { scrollBar } from '../../dialogs/scroll-bar.ts'
  import { insetFocus } from '../../theme/classes.ts'
  let { screen }: { screen: GameScreen } = $props()
  const host = getContext<Host>('host')
  const { game, ui, t } = host
  const { selected, depth } = game
  const file = $derived(screen.type === 'select' ? (game.file('select', screen.id) as SelectFile) : undefined)
  const tab = $derived(file?.tabs[$selected])
  const labels = $derived(file?.tabs.map((item) => $t(item.label ?? item.type)) ?? [])
  const icons = $derived(file?.tabs.map((item) => item.type) ?? [])
  let width = $state(0),
    height = $state(0),
    space = $state(0),
    count = $state(0),
    at = $state(0)
  let bar = $state<HTMLElement>()
  const trade = $derived(screen.type === 'shop' || screen.type === 'crafting')
  const kind = $derived(tab?.type ?? screen.type)
  const menu = $derived(['inventory', 'map', 'journal', 'skills', 'shop'].includes(kind))
  const custom = $derived(trade || menu || (tab && ['equipment', 'stats'].includes(tab.type)))
  const short = $derived(height <= (menu ? 420 : 260))
  let list = $state<HTMLElement>()
  const phone = $derived(menu ? width <= 520 || short : width < 600 && !short)
  const journal = $derived(kind === 'journal')
  const wholeRows = $derived(tab && !custom)
  const title = $derived(
    file
      ? phone
        ? labels[$selected]
        : $t('selectMenu')
      : !trade
        ? $t(screen.type)
        : $t(
            String(
              (game.file(screen.type === 'shop' ? 'shop' : 'recipes', screen.id) as { name?: string } | undefined)
                ?.name ?? screen.type,
            ),
          ),
  )
  const rows = $derived(Math.max(1, Math.floor((space - 10) / 54)))
  let previous: HTMLElement | null = null
  function measure(node: HTMLElement) {
    count = node.querySelectorAll(':scope > :not([role=dialog])').length
    at = Math.round(node.scrollTop / 54)
  }
  function keys(event: KeyboardEvent) {
    if (event.key === 'Tab' && $depth > 1) {
      const choices = list?.querySelectorAll<HTMLElement>('[role=dialog] button:not(:disabled)')
      if (choices?.length) {
        event.preventDefault()
        const focused = [...choices].indexOf(document.activeElement as HTMLElement)
        choices[(focused + (event.shiftKey ? -1 : 1) + choices.length) % choices.length]?.focus()
      }
    }
    if (event.key === '[' || event.key === ']') game.tab(event.key === '[' ? -1 : 1)
  }
  $effect(() => {
    const card = $depth > 1
    const name = labels[$selected] ?? title
    void tick().then(() => {
      if (!list?.isConnected) return
      const panel = card ? list.querySelector<HTMLElement>('[role=dialog]') : null
      const first = (panel ?? list).querySelector<HTMLElement>('button:not(:disabled):not([inert] *),input')
      const target = !card && previous?.isConnected ? previous : (first ?? panel ?? list)
      target.focus()
      if (!card) previous = null
      host.access.say(card ? (panel ?? list).innerText : (name ?? ''))
    })
  })
</script>

<div
  class={[
    'view game-screen absolute z-2 pointer-events-auto grid grid-rows-[minmax(0,1fr)] place-items-center',
    !menu && 'bg-(--scrim)',
  ]}
  bind:clientWidth={width}
  bind:clientHeight={height}
  role="dialog"
  aria-label={title}
  onkeydown={keys}
  onclickcapture={(event) => {
    if ($depth === 1 && list?.contains(event.target as Node)) previous = (event.target as Element).closest('button')
  }}
  tabindex="-1"
>
  {#snippet body()}
    <div class="relative flex-1 min-w-0 min-h-0" class:card={$depth > 1} bind:clientHeight={space}>
      {#key tab ?? screen}
        <div
          class:journal-body={journal}
          class="items overflow-auto snap-y snap-mandatory scroll-p-[10px] p-[10px] pr-[16px] mr-[4px] outline-none"
          data-whole-rows={wholeRows ? true : undefined}
          tabindex="-1"
          bind:this={list}
          use:scrollBar={measure}
          style:height={wholeRows ? rows * 54 + 10 + 'px' : '100%'}
        >
          {#if tab}
            {@const Tab = ui.tabs.get(tab.type)}
            {#if Tab}<Tab {screen} {tab} {bar} {short} narrow={short} />{/if}
          {:else}
            {@const Screen = ui.screens.get(screen.type)}
            {#if Screen}<Screen {screen} {bar} {short} />{/if}
          {/if}
        </div>
      {/key}
      {#if wholeRows && $depth === 1 && count > rows}
        <span
          class="absolute right-[9px] top-0 pointer-events-none flex flex-col justify-between leading-[22px]"
          style:height={rows * 54 + 10 + 'px'}
          aria-hidden="true"><span>{at ? '⌃' : ''}</span><span>{at + rows < count ? '⌄' : ''}</span></span
        >
        {#if rows === 1}<PositionDots {count} selected={at} />{/if}
      {/if}
    </div>
  {/snippet}
  {#if menu}
    <MenuShell {screen} {kind} title={title ?? ''} {labels} {icons} {short} bind:bar>
      {@render body()}
    </MenuShell>
  {:else}
    <section
      class={['min-h-0 w-full max-w-[960px] h-full flex flex-col bg-page', !phone && 'max-h-[640px] rounded-2xl']}
    >
      {#if !custom || (tab && !short)}<header class="flex items-center gap-1 px-[10px] min-h-[44px]">
          {#if $depth > 1}<button class={insetFocus} onclick={game.back} aria-label={$t('back')}>‹</button>{/if}
          {#if host.local}<PlayerChip
              player={screen.player}
              shape={host.look.playerMarks[screen.player] ?? 'circle'}
              label={$t('player', { number: screen.player + 1 })}
            />{/if}
          <h1 class="font-bold m-0">{title}</h1>
        </header>{/if}
      <div
        data-tab-bar
        bind:this={bar}
        class:outer={labels.length >= 6}
        class={[
          'flex items-center gap-1 shrink-0',
          phone && file ? 'order-1 p-1 justify-evenly' : 'px-[10px] justify-between',
        ]}
      >
        {#if file}<TabStrip {labels} {icons} selected={$selected} pick={game.pickTab} compact={phone} />{/if}
        <button class={[insetFocus, !phone && 'ml-auto']} aria-label={$t('close')} onclick={game.close}>×</button>
      </div>
      {@render body()}
    </section>
  {/if}
</div>

<style>
  .items:has(> :global([data-pack])),
  .items:has(> :global([data-part='menu-body'])) {
    padding: 0;
    margin: 0;
    overflow: hidden;
  }
  h1 {
    font-size: 1em;
  }
  button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    flex: none;
  }
  [data-whole-rows] > :global(:not([role='dialog'])) {
    scroll-snap-align: start;
    height: 44px;
    margin: 0;
  }
  [data-whole-rows] > :global(:not([role='dialog']) + :not([role='dialog'])) {
    margin-top: 10px;
  }
</style>
