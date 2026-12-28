<script lang="ts">
  import { compactLabel } from '../touch-layout/word.ts'
  import { pages } from '../hints/pages.ts'
  import { keyName } from '../remap/remap.ts'
  import PlayerChip from '../local-input/PlayerChip.svelte'
  import { deviceName } from '../local-input/local.ts'
  import type { ReadableAtom } from 'nanostores'
  import type { Device } from '../devices/device.ts'
  import type { Host } from '../host/host.ts'
  import { type Place, type Slide, hintsFor, slideOf, slides } from '../hints/hints.ts'
  import { padPicture } from '../hints/pad-pictures.ts'

  /** The strip under the game: one slide per way to play, on the device in use, with the controls for where it is. */
  let { host, device, place, height, box, waiting, paginate }: Props & Extra = $props()
  type Extra = { box: HTMLElement; waiting: ReadableAtom<boolean>; paginate: boolean }
  type Props = { host: Host; device: ReadableAtom<Device>; place: ReadableAtom<Place>; height: ReadableAtom<number> }
  // svelte-ignore state_referenced_locally
  const { t, controls, touchControls, touchFaces, settings } = host
  // svelte-ignore state_referenced_locally
  const selected = host.local?.selected,
    playing = host.local?.playing,
    pending = host.local?.pending,
    board = host.local?.board
  const arrows = { horizontal: '↔', vertical: '↕' }
  const legend = $derived(
    $touchControls.map(({ action, label, kind, axis }) => ({
      label,
      face: kind === 'stick' ? (axis ? arrows[axis] : '◎') : ($touchFaces[action] ?? compactLabel($t(label))),
    })),
  )
  const player = $derived($board ? $pending?.index : $selected)
  const seat = $derived($board ? $pending?.seat : player === undefined ? null : $playing?.[player])
  const active = $derived<typeof seat>(seat && !$board && $device === 'touch' && host.online?.play.state ? {} : seat)
  const colours = $derived(host.lookAt($settings.palette, $settings.playerOrder).colours)
  const key = $derived(active?.keys === undefined ? undefined : host.local?.joinKeys()[active.keys])
  let before = $state(false),
    after = $state(false)
  let pager: ReturnType<typeof pages> | undefined
  const more = (step: number) => (step < 0 ? before : after)
  const names: Record<Slide, string> = { touch: 'deviceTouch', pad: 'devicePad', desk: 'deviceDesk' }

  let scroller: HTMLElement | undefined = $state()
  // svelte-ignore state_referenced_locally
  let showing: Slide = $state(slideOf(device.get()))
  const at = $derived(slides.indexOf(showing))
  const inUse = $derived(
    active ? (active.pad !== undefined ? 'pad' : active.keys !== undefined ? 'desk' : 'touch') : slideOf($device),
  )

  const still = (): boolean =>
    $settings.motion > 0 || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  /** Goes to a slide: smoothly, or at once with Less motion or the browser's reduced motion. */
  function go(slide: Slide | undefined, smooth = true): void {
    if (!slide || !scroller) return
    showing = slide
    const left = slides.indexOf(slide) * scroller.clientWidth
    scroller.scrollTo({ left, behavior: smooth && !still() ? 'smooth' : 'instant' })
  }
  let section: HTMLElement | undefined = $state()
  /** One slide along. At an end its button goes dim and drops the focus, so the other one takes it. */
  function turn(step: -1 | 1): void {
    const kept = section?.contains(document.activeElement) === true
    if (more(step)) pager?.turn(step)
    else go(slides[at + step])
    if (kept && !more(step) && slides[at + step] === undefined)
      section?.querySelectorAll<HTMLElement>('.turn')[step < 0 ? 1 : 0]?.focus()
  }
  let previous: Slide | undefined
  $effect(() => {
    go(inUse, previous !== undefined && previous !== inUse && !active)
    previous = inUse
  })
  $effect(() => {
    if (!scroller) return
    const sizes = new ResizeObserver(() => go(showing, false))
    sizes.observe(scroller)
    return () => sizes.disconnect()
  })

  /** After a swipe, the slide it settled on. */
  function settled(): void {
    if (!scroller || scroller.clientWidth === 0) return
    showing = slides[Math.round(scroller.scrollLeft / scroller.clientWidth)] ?? showing
  }
  const scrollSettleMs = 150
  let quiet: ReturnType<typeof setTimeout> | undefined
  const scrolled = (): void => {
    if ('onscrollend' in window) return
    clearTimeout(quiet)
    quiet = setTimeout(settled, scrollSettleMs)
  }

  /** Every key on the strip stays there: neither the menu nor the game hears it. The arrows change the slide. */
  function keydown(event: KeyboardEvent): void {
    event.stopPropagation()
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    turn(event.key === 'ArrowLeft' ? -1 : 1)
  }

  /** Until the first press (`waiting`) the hint floats in `box`, read with "Tap to try"; the strip is blank (D7). */
  function inBox(bar: HTMLElement) {
    box.append(bar)
    box.querySelector('.automata-press-to-start')?.setAttribute('aria-describedby', bar.id)
    return { destroy: () => bar.remove() }
  }

  /** A line too long for its slide fades at its right edge while there is more of it to scroll to. */
  // `watched` is what the line is drawn from: when it changes, the check runs again.
  function fades(line: HTMLElement, watched: unknown[]) {
    if (watched[0]) {
      const current = pages(line, (left, right) => {
        before = left
        after = right
      })
      pager = current
      return {
        update: current.update,
        destroy() {
          current.destroy()
          if (pager === current) {
            pager = undefined
            before = after = false
          }
        },
      }
    }
    const check = (): void =>
      void line.classList.toggle('more', line.scrollLeft + line.clientWidth < line.scrollWidth - 1)
    const sizes = new ResizeObserver(check)
    sizes.observe(line)
    line.addEventListener('scroll', check, { passive: true })
    return { update: check, destroy: () => sizes.disconnect() }
  }
</script>

{#snippet hints(slide: Slide)}
  {@const here = $board ? ({ kind: 'join', key: key ? keyName(key) : 'Space' } as const) : $place}
  {#each hintsFor(slide, here, $controls, legend) as hint, index (index)}
    {@const label = $t(hint.label)}
    <span class="hint">
      {#if hint.face && !$waiting}
        {@const arrow = hint.face === arrows.horizontal || hint.face === arrows.vertical}
        <kbd class="face" aria-hidden={arrow || hint.face === '◎' || label.endsWith(` · ${hint.face}`)}>
          {#if arrow}
            <svg viewBox="0 0 24 24" width="1.15em" height="1.15em" aria-hidden="true">
              <path
                transform={hint.face === arrows.vertical ? 'rotate(90 12 12)' : undefined}
                d="M3 12h18M7.5 7.5 3 12l4.5 4.5M16.5 7.5 21 12l-4.5 4.5"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          {:else}{hint.face}{/if}
        </kbd>
      {:else if hint.face && index > 0}
        <span>·</span>
      {/if}
      {#if $waiting || hint.face !== label}<span>{label}</span>{/if}
      {#each hint.inputs as input, inputIndex (inputIndex)}
        {#if 'picture' in input}
          {@const picture = padPicture(input.picture)}
          <span class="picture" role="img" aria-label={$t(picture?.word ?? '')}>{@html picture?.svg}</span>
        {:else if 'cap' in input}
          <kbd class:axis={input.axis}>{input.cap}</kbd>
        {:else}
          <span class="words">{$t(input.word)}</span>
        {/if}
      {/each}
    </span>
  {/each}
{/snippet}

{#snippet arrow(step: -1 | 1)}
  <button
    type="button"
    class="turn"
    aria-label={$t(step < 0 ? 'previousControls' : 'nextControls')}
    disabled={!more(step) && slides[at + step] === undefined}
    onmousedown={(event) => event.preventDefault()}
    onclick={() => turn(step)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={step < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the keys come from its own buttons) -->
<section
  class="automata-controls-banner"
  bind:this={section}
  class:tall={$height > 64}
  style="height:{$height}px"
  style:font-family={$settings.readableFont && host.readableFont ? host.look.fonts.readable : undefined}
  aria-label={$t('controls')}
  data-device={$device}
  data-slide={showing}
  onkeydown={keydown}
>
  {@render arrow(-1)}
  <div class="slides" bind:this={scroller} onscroll={scrolled} onscrollend={settled}>
    {#each slides as slide (slide)}
      {@const paged = (host.local || (paginate && slide !== 'touch')) && slide === showing}
      <div
        class="slide"
        inert={slide !== showing}
        role="group"
        aria-roledescription="slide"
        aria-label={$t(names[slide])}
        aria-current={slide === inUse ? 'true' : undefined}
      >
        <span class="name"
          >{#if active && player !== undefined && slide === inUse}<span
              class="owner"
              style:--ink={colours.player[player]}
              style:--page={colours.page}
              style:color={colours.words}
              ><PlayerChip
                {player}
                shape={host.look.playerMarks[player] ?? 'circle'}
                label={$t('player', { number: player + 1 })}
              /></span
            >{deviceName(active, $t)}{:else}{$t(names[slide])}{/if}{#if slide === inUse}<span
              class="dot"
              role="img"
              aria-label={$t('deviceInUse')}
            ></span>{/if}</span
        >
        {#key paged}
          <span
            class="line"
            class:paged
            class:legend={slide === 'touch' && $place.kind === 'play' && !$board}
            class:wraps={$place.kind === 'replay'}
            use:fades={[paged, $place, $controls, legend, $t, $waiting, $pending, $board]}
          >
            {#if !$waiting}{@render hints(slide)}{/if}
          </span>
        {/key}
      </div>
    {/each}
  </div>
  {@render arrow(1)}
</section>
{#if $waiting}
  <div id="automata-floating-hint" class="automata-floating-hint" use:inBox role="note">
    <i aria-hidden="true"></i>{@render hints(inUse)}
  </div>
{/if}

<style>
  .slide .paged {
    width: 100%;
    position: relative;
    overflow: hidden;
    gap: 12px;
  }
  .tall .slide .paged {
    gap: 24px;
  }
  @container (max-width: 420px) {
    .tall .slide .line.paged {
      gap: 12px;
    }
  }
  .paged .hint {
    flex: none;
    max-width: 100%;
    white-space: normal;
  }
  .owner {
    background: var(--page, #f4f6f8);
    color: #131a22;
    border-radius: 2em;
    padding: 0.22em 0.55em;
  }
  .owner :global(.mark) {
    display: flex;
    align-items: center;
    gap: 0.25em;
  }
  .owner :global(svg) {
    fill: var(--ink) !important;
  }
  .automata-controls-banner,
  .automata-floating-hint {
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    font:
      500 15px/1.2 var(--automata-letters, 'Noto Sans'),
      system-ui,
      -apple-system,
      'Segoe UI',
      sans-serif;
  }
  .automata-controls-banner {
    container-type: inline-size;
    touch-action: pan-x pan-y;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 4px;
    background: #14141c;
    color: #fff;
    border-top: 1px solid #2e2e3a;
  }
  /* Board 7: a white pill at the bottom middle of the game's box, over the dimmed picture; taps go through to it. */
  .automata-floating-hint {
    position: absolute;
    z-index: 31;
    left: 50%;
    bottom: 10px;
    transform: translateX(-50%);
    pointer-events: none;
    box-sizing: border-box;
    max-width: calc(100% - 16px);
    min-height: 44px;
    padding: 8px 18px 8px 10px;
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
    overflow: hidden;
    border-radius: 999px;
    background: #fff;
    color: #131a22;
    box-shadow: 0 6px 24px #0006;
    font-weight: 600;
  }
  .automata-floating-hint:has(.hint + .hint) {
    width: max-content;
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 4px;
    border-radius: 24px;
  }
  .automata-floating-hint .hint {
    max-width: 100%;
    white-space: normal;
    flex-wrap: wrap;
    justify-content: center;
  }
  .automata-floating-hint i {
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2px solid;
  }
  /* "Tap to try" keeps clear of the bar: its middle moves up by the bar's room. */
  :global(.automata-press-to-start:has(~ .automata-floating-hint)) {
    padding-bottom: 64px;
  }
  .turn {
    -webkit-tap-highlight-color: transparent;
    flex: none;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
  .turn:hover:not(:disabled) {
    background: #2a2a36;
  }
  .turn:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .turn:focus-visible {
    outline: 3px solid #ffd23f;
    outline-offset: -3px;
  }
  .turn svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .slides,
  .line {
    min-width: 0;
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .slides {
    touch-action: pan-x pan-y;
    flex: 1 1 auto;
    height: 100%;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
  }
  .slides::-webkit-scrollbar,
  .line::-webkit-scrollbar {
    display: none;
  }
  .slide {
    flex: 0 0 100%;
    min-width: 0;
    scroll-snap-align: start;
    scroll-snap-stop: always;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .tall .slide {
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 8px;
  }
  .hint,
  .name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .name {
    flex: none;
    font-weight: 700;
    color: #c8c8d4;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #ffd23f;
  }
  .line {
    align-items: center;
    gap: 18px;
    white-space: nowrap;
  }
  .tall .line:has(.hint:only-child) {
    padding-block: 2px;
    white-space: normal;
  }
  .line.legend:not(.paged) {
    flex-wrap: wrap;
    gap: 4px 12px;
    padding-block: 2px;
  }
  @container (max-width: 420px) {
    .line.legend:not(.paged) {
      gap: 6px;
    }
    .legend .hint {
      gap: 4px;
    }
    .legend kbd.face {
      padding-inline: 4px;
    }
  }
  @container (min-width: 500px) {
    .tall .slide:has(.line.legend:not(.paged)) {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 16px;
    }
  }
  kbd.face {
    min-width: 26px;
    height: 26px;
    padding: 0 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-color: #c9d1d9;
    font-size: 13px;
    font-weight: 700;
  }
  /* A replay's four hints wrap to a second row in a narrow strip, whole, rather than run under Next. */
  .line.wraps {
    flex-wrap: wrap;
    gap: 4px 14px;
  }
  .line:global(.more):not(.legend) {
    mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent);
  }
  kbd {
    box-sizing: border-box;
    font: inherit;
    font-weight: 600;
    min-width: 1.6em;
    padding: 1px 6px;
    text-align: center;
    border: 1px solid #8a8a9a;
    border-radius: 6px;
  }
  kbd.axis {
    max-width: 14em;
    white-space: normal;
    text-wrap: balance;
  }
  .line .words {
    color: #c8c8d4;
  }
  .picture {
    display: inline-flex;
  }
  .picture :global(svg) {
    width: 24px;
    height: 24px;
  }
  .picture :global(.cut) {
    fill: #14141c;
    font-family: inherit;
  }
</style>
