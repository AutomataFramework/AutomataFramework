<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Host, GameScreen } from '../host/host.ts'
  import PlayerChip from '../local-input/PlayerChip.svelte'
  import { paths } from '../selection/paths.ts'
  import { scrollFades } from './fades.ts'

  let {
    screen,
    kind,
    title,
    labels,
    icons,
    short,
    bar = $bindable(),
    children,
  }: {
    screen: GameScreen
    kind: string
    title: string
    labels: string[]
    icons: string[]
    short: boolean
    bar: HTMLElement | undefined
    children: Snippet
  } = $props()
  const host = getContext<Host>('host')
  const { game, t, local } = host
  const { selected, depth } = game
  let tabs = $state<HTMLElement>()
  $effect(() => {
    const active = tabs?.children[$selected]
    if (!active || !tabs) return
    const reveal = () => active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const observer = new ResizeObserver(reveal)
    observer.observe(tabs)
    reveal()
    return () => observer.disconnect()
  })
</script>

<div data-part="scrim">
  <section data-part="menu" data-menu={kind} class:book={kind === 'journal'} use:scrollFades>
    {#if labels.length}
      <nav data-part="tabbar" aria-label={$t('selectMenu')}>
        <kbd data-part="keycap">[</kbd>
        <div
          role="tablist"
          aria-orientation={short ? 'vertical' : 'horizontal'}
          inert={$depth > 1}
          data-scroller
          bind:this={tabs}
        >
          {#each labels as label, index (index)}
            <button
              data-part="tab"
              role="tab"
              aria-label={label}
              aria-selected={index === $selected}
              onclick={() => game.pickTab(index)}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                stroke-width="2"
                stroke-linejoin="round"
              >
                <path d={paths[icons[index] ?? ''] ?? 'M4 5H20M4 12H20M4 19H20'} />
              </svg>
              <span>{label}</span>
            </button>
          {/each}
        </div>
        <kbd data-part="keycap">]</kbd>
      </nav>
    {/if}
    <div data-part="menu-head" data-tab-bar>
      {#if $depth > 1}<button aria-label={$t('back')} onclick={game.back}>‹</button>{/if}
      {#if local}<PlayerChip
          player={screen.player}
          shape={host.look.playerMarks[screen.player] ?? 'circle'}
          label={$t('player', { number: screen.player + 1 })}
        />{/if}
      <h1 data-part="menu-title">{title}</h1>
      <!-- Extensions dock controls before the last child of their bar. -->
      <div data-part="purse" bind:this={bar}><span hidden></span></div>
      <button data-part="menu-close" aria-label={$t('close')} onclick={game.close}>
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path d="M5 5L19 19M5 19L19 5" />
        </svg>
      </button>
    </div>
    {@render children()}
    <footer data-part="menu-foot">
      {#if labels.length}<span><kbd data-part="keycap">[</kbd><kbd data-part="keycap">]</kbd>{$t('hintChange')}</span
        >{/if}
      <span><kbd data-part="keycap">↑</kbd><kbd data-part="keycap">↓</kbd>{$t('hintMove')}</span>
      <span><kbd data-part="keycap">Esc</kbd>{$t('close')}</span>
    </footer>
  </section>
</div>
