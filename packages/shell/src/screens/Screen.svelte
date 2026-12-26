<script lang="ts" module>
  import { createFolds } from '../replay/fold/open.ts'
  // The drop-down open on each screen, for this visit of the page (criterion 18).
  const folds = createFolds()
</script>

<script lang="ts">
  import { graphicsLevels, qualityIndex, qualityName } from '../page/graphics.ts'
  import { menuItems } from '../lobby/menu.ts'
  import Lobby from '../lobby/Lobby.svelte'
  import Join from '../lobby/join/Join.svelte'
  import PlayerControls from '../player-controls/PlayerControls.svelte'
  import { getContext, tick } from 'svelte'
  import { scrollBar } from '../dialogs/scroll-bar.ts'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Curved } from '../theme/corner.ts'
  import type { Item, Screen } from '../formats/screen-schemas.ts'
  import type { Host } from '../host/host.ts'
  import PositionDots from '../dialogs/position-dots/PositionDots.svelte'
  import Footer from '../credits/Footer.svelte'
  import Button from './Button.svelte'
  import Image from './Image.svelte'
  import List from './List.svelte'
  import Slider from '../rows/slider/Slider.svelte'
  import Steps from './Steps.svelte'
  import Switch from './Switch.svelte'
  import Text from './Text.svelte'
  import * as ui from '../theme/classes.ts'
  import { controlsList, type Now, shows } from '../frames/shows.ts'
  import Section from '../replay/fold/Section.svelte'
  import { before, settle } from '../replay/fold/drop.ts'
  import Status from '../controls/Status.svelte'
  import { usableLayouts } from '../controls/layouts.ts'

  // In a short box (16em: a phone sideways under a page's bars, a small frame) a smaller title, no line above it and rows
  // 44 px tall show a row between title and Back. Up to 46em (720 px) the card packs a little, so Sound shows all rows.
  // There the list's top room is cut to the focus ring and a row's label sits closer to its setting, so the row under
  // an open drop-down's heading stays on one line and shows whole.
  const short = {
    card: '[@container(max-height:16em)]:max-h-full [@container(max-height:16em)]:gap-7 [@container(max-height:16em)]:pt-5 [@container(max-height:16em)]:pb-5 [@container(16em<height<=46em)]:pt-8 [@container(16em<height<=46em)]:pb-8',
    hidden: '[@container(max-height:16em)]:hidden',
    title: '[@container(max-height:16em)]:text-[length:min(1.3em,7cqw)]',
    pinned: '[@container(max-height:16em)]:[&>.item]:min-h-[44px] [@container(max-height:16em)]:[&>.item]:py-1',
    list: '[@container(max-height:16em)]:gap-3 [@container(max-height:16em)]:pt-[4px] [@container(max-height:16em)]:[&>.item]:min-h-[44px] [@container(max-height:16em)]:[&>.item]:py-1 [@container(max-height:16em)]:[&>.item]:gap-x-6 [@container(16em<height<=46em)]:gap-4',
  }
  let { screen }: { screen: Screen } = $props()
  const host = getContext<Host>('host')
  const { t, settings, hasSave, hasReplay, controls, stageWidth, notice, canSkip, has } = host

  const canPlus = host.game.canPlus
  const now: Now = $derived({
    has: $has,
    canPlus: !!$canPlus,
    difficulty: !!host.game.difficulty,
    saved: $hasSave,
    multiplayer: !!host.local,
    online: !!host.online,
    replay: $hasReplay,
    sharpScreen: host.sharpScreen,
    readableFont: host.readableFont,
    canBuzz: host.canBuzz,
    fullscreen: host.fullscreen.can,
    layouts: usableLayouts(host.layouts, $has).length > 0,
    canTap: $controls.some((row) => row.canTap),
  })
  const items = $derived(menuItems(screen, now))
  type Row = Exclude<Item, { type: 'section' | 'panel' }>
  // A press on a heading opens it and closes the other; then its rows fade in and the list makes room (`fold/`).
  let pressedAt = $state(0)
  const open = $derived((void pressedAt, folds.openOn(screen.id)))
  async function press(id: string): Promise<void> {
    if (!list) return
    const was = before(list)
    const closed = open
    folds.press(screen.id, id)
    pressedAt += 1
    await tick()
    const heading = (name: string | undefined) => list?.querySelector<HTMLElement>(`[data-section="${name}"]`) ?? null
    const pressed = heading(id)
    if (list && pressed) settle(list, was, pressed, closed === id ? null : heading(closed))
  }
  // A screen with a row that shows a setting is a list of settings: its rows line up on the left. Else it is a menu of
  // actions, and every label sits in the middle of its button.
  const isRow = (item: Item): boolean =>
    item.type === 'panel'
      ? item.items.some(isRow)
      : item.type === 'button'
        ? item.shows !== undefined
        : !['text', 'image'].includes(item.type)
  const rows = $derived(items.some(isRow))
  const mainIndex = $derived(items.findIndex((item) => item.type === 'button' && item.main === true))
  // A list can grow past the box (six languages on "Pick your language"), so its screen's main button is pinned under
  // the rows, out of the scrolling part: the rows scroll and the one main action stays in sight. A screen may also pin
  // a button itself (the next-episode screen's Main menu, step 10 design round I2).
  const scrolls = $derived(items.some((item) => item.type === 'list' && item.scrolls))
  const moving = $derived(scrolls && !$settings.motion)
  const lists = $derived(items.some((item) => item.type === 'list'))
  // Short save lists trade space around the heading and Back for a whole card and bin above the fade.
  const saves = $derived(items.some((item) => item.type === 'list' && item.from === 'saves'))
  const pinned = $derived(lists ? items[mainIndex] : items.find((one) => one.type === 'button' && one.pinned === true))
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

  let position = $state(0)
  let count = $state(0)
  let more = $state(false)
  let above = $state(false)
  // A menu whose buttons in one column do not fit the box puts them two to a row after its main button. A new size of
  // box starts again from one column.
  let pairs = $state(false)
  const resized = (): void => void (pairs = false)
  const multiplayer = $derived(host.local && items.some((one) => one.type === 'button' && one.does === 'resume'))
  const actions = $derived(!rows && !pinned)
  const plusMenu = $derived(items.some((item) => item.type === 'button' && item.does === 'new-game-plus'))
  const menu = $derived(!rows && items.filter((item) => item.type === 'button').length > 2)
  // The last 2.2em of the list fades while more is hidden below, and the first 2.2em while some is hidden above. A list
  // under 8em tall (a game's 212 px box) keeps a 0.44em band instead, no taller than its 10 px foot room at Bigger text
  // 2: a wider one lay over a save card's words, and none left no sign of the rows below (step 10, review I1 and I4).
  let faded = $state(true)
  function fade(node: HTMLElement): void {
    if (saves) {
      const cards = node.querySelectorAll('.save-row')
      count = getComputedStyle(node).getPropertyValue('--save-paging') ? cards.length : 0
      position = Math.min(count - 1, Math.round(node.scrollTop / (node.clientHeight || 1)))
    }
    if (menu && node.scrollHeight - node.clientHeight > 1) pairs = true
    more = node.scrollHeight - node.clientHeight - node.scrollTop > 6
    faded = node.clientHeight >= 8 * parseFloat(getComputedStyle(node).fontSize)
    above = node.scrollTop > 6 && node.clientHeight > 6 * parseFloat(getComputedStyle(node).fontSize)
  }
</script>

<svelte:window onresize={resized} />

{#snippet row(item: Row, main: boolean)}
  {#if item.type === 'button'}
    <Button {item} {main} />
  {:else if item.type === 'text'}
    <Text {item} />
  {:else if item.type === 'image'}
    <Image {item} />
  {:else if item.type === 'slider'}
    <Slider {item} value={$settings[item.setting] as number} onchange={(v) => host.set(item.setting, v as never)} />
  {:else if item.type === 'steps' && item.setting === 'graphics'}
    {@const choices = [0 as const, ...graphicsLevels(host.qualities)]}
    <Steps
      label={item.label}
      levels={choices.map((level) => item.levels[level] ?? 'graphicsUltra')}
      value={Math.max(
        0,
        choices.findIndex((level) => level === qualityIndex($settings.graphics)),
      )}
      onchange={(index) => {
        const level = choices[index]
        host.set('graphics', level ? qualityName(level) : 0)
      }}
    />
    {#key $settings.graphics}
      {#each host.lowered?.() ?? [] as entry}
        <small>{entry.setting} &middot; {entry.reason}</small>
      {/each}
    {/key}
  {:else if item.type === 'steps'}
    <Steps
      label={item.label}
      levels={item.levels}
      value={$settings[item.setting] as number}
      onchange={(v) => host.set(item.setting, v as never)}
    />
  {:else if item.type === 'switch'}
    <Switch {item} value={$settings[item.setting] as boolean} onchange={(v) => host.set(item.setting, v as never)} />
  {:else if item.type === 'list'}
    <List {item} />
  {/if}
{/snippet}

{#if host.online && screen.id.startsWith('lobby-')}<Lobby name={screen.id.slice(6)} online={host.online} />
{:else if host.local && screen.id === 'join'}<Join local={host.local} />
{:else if host.local && screen.layout !== 'splash' && screen.items.some(controlsList) && host.local.playing
    .get()
    .some(Boolean)}<PlayerControls local={host.local} />
{:else if screen.layout === 'splash'}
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
    class={[
      'screen',
      {
        'plus-offer': screen.id === 'new-game-plus',
        'plus-menu': plusMenu,
      },
      ui.card,
      moving && 'h-full [&>.scroll-bar]:hidden',
      multiplayer &&
        '[@container(max-height:256px)]:w-[min(96%,34em)]! [@container(max-height:256px)]:gap-[12px]! [@container(max-height:256px)]:py-[10px]! [@container(max-height:256px)]:text-[length:min(1em,19px)]',
      panel ? ['panel', ui.short] : [ui.tall, short.card],
      actions && '[@container(max-height:220px)]:py-[3px]!',
      saves && 'save-list [@container(max-height:16em)]:py-[5px]! [@container(max-height:16em)]:gap-[10px]!',
    ]}
    aria-label={screen.title ? $t(screen.title) : undefined}
    use:shape={{ corner: host.look.corners.card, curved, skin: screen.skin }}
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
        multiplayer &&
          'flex! flex-row! flex-wrap! content-start [&>.nav]:pl-6! [&>.nav]:pr-16! [&_.chev]:right-5! [&>.item]:w-auto! [@container(max-height:256px)]:[&>.item]:basis-[calc(50%_-_.5em)]! [@container(max-height:256px)]:[&>.item]:min-h-[44px]! [@container(max-height:256px)]:gap-3! [&>.item]:flex-[1_0_calc(50%_-_.5em)] [&>.item]:min-w-max [&>.item]:min-h-[max(44px,2.5em)] [@container(min-height:257px)]:[&>.primary]:basis-full!',
        ui.list,
        moving &&
          'flex-1 overflow-clip! m-0! p-0! [mask-image:linear-gradient(transparent,#000_min(2.2em,25%),#000_max(100%_-_2.2em,75%),transparent)]!',
        short.list,
        { more, rows, pairs },
        saves && !faded && 'scroll-pt-[4px] scroll-pb-[10px]',
        actions &&
          '[@container(max-height:300px)]:[&>.item]:min-h-[44px] [@container(max-height:300px)]:pt-[4px] [@container(max-height:300px)]:gap-3',
        !multiplayer &&
          pairs &&
          'grid! grid-cols-2 gap-x-5.5 [&>.item:not(.primary)]:px-6 [&>:not(.item:not(.primary))]:col-span-2',
        !moving && (above ? (more ? ui.fadesBoth : ui.fadesAbove) : more && ui.fades),
        !faded && '[--fade:0.44em]',
      ]}
      use:scrollBar={fade}
      bind:this={list}
    >
      {#each items as item, i (`${item.type}-${'id' in item ? item.id : i}`)}
        {#if item.type === 'section'}
          <Section {item} open={open === item.id} onpress={() => press(item.id)}>
            {#snippet rows()}
              {#each item.items.filter((one) => shows(one, now)) as one, j (`${one.type}-${'id' in one ? one.id : j}`)}
                {@render row(one, false)}
              {/each}
            {/snippet}
          </Section>
        {:else if item.type === 'panel'}
          <div
            class="relative isolate flex flex-none flex-col gap-5 p-[10px] [&>.shape_.body]:fill-page"
            use:shape={{ corner: host.look.corners.card, skin: item.skin }}
          >
            {#each item.items.filter((one) => shows(one, now)) as one, j (one.id ?? j)}
              {@render row(one, one.type === 'button' && one.main === true)}
            {/each}
          </div>
        {:else if item !== pinned}
          {@render row(item, i === mainIndex)}
          {#if host.local && item.type === 'button' && item.does === 'resume'}
            {@const n = host.local.playing.get().filter(Boolean).length}
            <button
              use:shape={{ corner: host.look.corners.button }}
              class="item players isolate [&>.shape_.body]:fill-button relative justify-center gap-x-0! [@container(min-height:257px)]:basis-full! flex items-center text-button-words px-10 font-bold"
              aria-label="{$t('players')} · {$t('nPlaying', { n })}"
              onclick={() => host.send('players')}
              >{$t('players')}
              <span class="text-muted ml-[.25em]">
                · <span class="[@container(max-height:256px)]:hidden">{$t('nPlaying', { n })}</span><b
                  class="hidden [@container(max-height:256px)]:inline">{n}</b
                ></span
              > <i class="absolute right-5 not-italic">›</i></button
            >
          {/if}
        {/if}
      {/each}
    </div>
    {#if saves && count > 1}<div class="save-dots"><PositionDots {count} selected={position} /></div>{/if}
    {#if pinned?.type === 'button'}
      <div class="pinned flex flex-none flex-col {short.pinned}">
        <Button item={pinned} main={pinned.main === true} />
      </div>
    {/if}
    {#if screen.items.some(controlsList)}<Status />{/if}
    {#if moving}<Footer />
    {:else if screen.back || scrolls}
      <button class="back {ui.back}" onclick={() => host.send('back')}>‹ {$t('back')}</button>
    {/if}
  </section>
{/if}
