<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Curved } from '../theme/corner.ts'
  import type { Item, Screen } from '../formats/formats.ts'
  import type { Host } from '../host/host.ts'
  import Button from './Button.svelte'
  import Image from './Image.svelte'
  import List from './List.svelte'
  import Slider from './Slider.svelte'
  import Steps from './Steps.svelte'
  import Switch from './Switch.svelte'
  import Text from './Text.svelte'
  import * as ui from '../theme/classes.ts'
  import { deviceShows } from './when.ts'

  // In a short box (16em: a phone sideways under a page's bars, a small frame) a smaller title, no line above it and rows
  // 44 px tall show a row between title and Back. Up to 46em (720 px) the card packs a little, so Sound shows all rows.
  const short = {
    card: '[@container(max-height:16em)]:max-h-full [@container(max-height:16em)]:gap-7 [@container(max-height:16em)]:pt-5 [@container(max-height:16em)]:pb-5 [@container(16em<height<=46em)]:pt-8 [@container(16em<height<=46em)]:pb-8',
    hidden: '[@container(max-height:16em)]:hidden',
    title: '[@container(max-height:16em)]:text-[length:min(1.3em,7cqw)]',
    list: '[@container(max-height:16em)]:gap-3 [@container(max-height:16em)]:[&>.item]:min-h-[44px] [@container(max-height:16em)]:[&>.item]:py-1 [@container(16em<height<=46em)]:gap-4',
  }
  let { screen }: { screen: Screen } = $props()
  const host = getContext<Host>('host')
  const { t, settings, hasSave, stageWidth, notice, canSkip, has } = host

  const shows = (item: Item, saved: boolean): boolean => {
    const device = deviceShows(item.when, $has)
    if (device !== undefined) return device
    if (item.type === 'steps') return item.when !== 'sharp-screen' || host.sharpScreen
    // The letters switch would do nothing without the font: where the game has none, it is not there.
    if (item.type === 'switch' && item.setting === 'readableFont' && !host.readableFont) return false
    if (item.type === 'switch') return item.when !== 'can-buzz' || host.canBuzz
    if (item.type !== 'button' || item.when === undefined) return true
    if (item.when === 'can-fullscreen') return host.fullscreen.can
    return (item.when === 'has-save') === saved
  }
  const items = $derived(screen.items.filter((item) => shows(item, $hasSave)))
  // A screen with a row that shows a setting is a list of settings: its rows line up on the left. Else it is a menu of
  // actions, and every label sits in the middle of its button.
  const rows = $derived(
    items.some((item) => (item.type === 'button' ? item.shows !== undefined : !['text', 'image'].includes(item.type))),
  )
  const mainIndex = $derived(items.findIndex((item) => item.type === 'button' && item.main === true))
  // Under 600 px the card is a sheet and only its top two corners are curved.
  // A panel sits at the top, so only its bottom corners are curved on a narrow stage.
  const panel = $derived(screen.layout === 'panel')
  const curved: Curved = $derived($stageWidth >= 600 ? [true, true, true, true] : [!panel, !panel, panel, panel])

  // A part that goes (its device went) takes the focus with it: the focus goes to the screen's first part.
  let list: HTMLElement | undefined = $state()
  let focusInside = false
  $effect.pre(() => {
    void items
    focusInside = list?.contains(document.activeElement) === true
  })
  $effect(() => {
    void items
    if (focusInside && list && !list.contains(document.activeElement))
      list.querySelector<HTMLElement>('button')?.focus()
  })

  let more = $state(false)
  let above = $state(false)
  // A menu whose buttons in one column do not fit the box puts them two to a row after its main button. A new size of
  // box starts again from one column.
  let pairs = $state(false)
  const resized = (): void => void (pairs = false)
  const menu = $derived(!rows && items.filter((item) => item.type === 'button').length > 2)
  // The last 2.2em of the list fades while more is hidden below, and the first 2.2em while some is hidden above, unless
  // the list is under 6em tall, where the two fades would meet over its one row.
  function fade(node: HTMLElement) {
    const check = (): void => {
      if (menu && node.scrollHeight - node.clientHeight > 1) pairs = true
      more = node.scrollHeight - node.clientHeight - node.scrollTop > 6
      above = node.scrollTop > 6 && node.clientHeight > 6 * parseFloat(getComputedStyle(node).fontSize)
    }
    node.addEventListener('scroll', check)
    addEventListener('resize', resized)
    const watcher = new ResizeObserver(check)
    watcher.observe(node)
    for (const child of node.children) watcher.observe(child)
    check()
    return {
      destroy(): void {
        node.removeEventListener('scroll', check)
        removeEventListener('resize', resized)
        watcher.disconnect()
      },
    }
  }
</script>

{#if screen.layout === 'splash'}
  <!-- svelte-ignore a11y_click_events_have_key_events -- any key skips the splash: the shell listens for keys on the window -->
  <div
    class="splash {ui.splash}"
    use:enter={'fade'}
    role="button"
    tabindex="0"
    aria-label={[
      screen.title ? $t(screen.title) : '',
      ...screen.items.flatMap((i) => (i.type === 'text' ? [$t(i.words)] : [])),
    ].join('. ')}
    onclick={() => host.send('skip')}
  >
    <div class="logo {ui.logo}" use:enter={'logo'}>
      {#each screen.items as item, i (i)}{#if item.type === 'image'}<Image {item} />{/if}{/each}
      {#if screen.title}<div class="name {ui.name}">{$t(screen.title)}</div>{/if}
    </div>
    {#if $canSkip}<div class="skip {ui.skip}">
        {#each screen.items as item, i (i)}{#if item.type === 'text'}<span>{$t(item.words)}</span>{/if}{/each}
      </div>{/if}
  </div>
{:else}
  <section
    class={['screen', ui.card, panel ? ['panel', ui.short] : [ui.tall, short.card]]}
    aria-label={screen.title ? $t(screen.title) : undefined}
    use:shape={{ corner: host.look.corners.card, curved }}
    use:enter={'card'}
  >
    {#if screen.title}
      <header class={ui.header}>
        {#if screen.above}<p class="eyebrow {ui.eyebrow} {short.hidden}">{$t(screen.above)}</p>{/if}
        <h1 class={[ui.title, panel ? ui.smallTitle : [ui.bigTitle, short.title]]}>{$t(screen.title)}</h1>
      </header>
    {/if}
    {#if $notice}<p class="notice {ui.notice}" role="alert" use:enter={'pop'}>{$notice}</p>{/if}
    <div
      class={[
        'items',
        ui.list,
        short.list,
        { more, rows, pairs },
        pairs && 'grid! grid-cols-2 gap-x-5.5 [&>.item:not(.primary)]:px-6 [&>:not(.item:not(.primary))]:col-span-2',
        above ? (more ? ui.fadesBoth : ui.fadesAbove) : more && ui.fades,
      ]}
      use:fade
      bind:this={list}
    >
      {#each items as item, i (`${item.type}-${'id' in item ? item.id : i}`)}
        {#if item.type === 'button'}
          <Button {item} main={i === mainIndex} />
        {:else if item.type === 'text'}
          <Text {item} />
        {:else if item.type === 'image'}
          <Image {item} />
        {:else if item.type === 'slider'}
          <Slider
            {item}
            value={$settings[item.setting] as number}
            onchange={(v) => host.set(item.setting, v as never)}
          />
        {:else if item.type === 'steps'}
          <Steps
            label={item.label}
            levels={item.levels}
            value={$settings[item.setting] as number}
            onchange={(v) => host.set(item.setting, v as never)}
          />
        {:else if item.type === 'switch'}
          <Switch
            {item}
            value={$settings[item.setting] as boolean}
            onchange={(v) => host.set(item.setting, v as never)}
          />
        {:else if item.type === 'list'}
          <List {item} />
        {/if}
      {/each}
    </div>
    {#if screen.back}
      <button class="back {ui.back}" onclick={() => host.send('back')}>‹ {$t('back')}</button>
    {/if}
  </section>
{/if}
