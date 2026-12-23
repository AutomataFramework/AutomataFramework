<script lang="ts">
  import Progress from '../dialogs/progress/Progress.svelte'
  import PlayerChip from '../local-input/PlayerChip.svelte'
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Parts } from './parts.ts'
  import { popupsPlace } from './place.ts'
  import * as ui from '../theme/classes.ts'
  import { shortBoxHeight } from '../touch-layout/arcs.ts'
  import { safeClass } from '../page/safe-box.ts'

  /** The pop-up messages, newest at the bottom, at the bottom middle of the game: over no title, control or button. */
  type Props = { parts: Parts; t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>; look: Look }
  let { parts, t, look }: Props = $props()
  // svelte-ignore state_referenced_locally
  const { popups, network } = parts
  // Controls come, go and move under a pop-up, so its place is found again whenever the page changes round it (Observer).
  // A screen keeps `--popups` free below.
  const plain = $derived($popups.filter((item) => item.count === undefined))
  const around = '.touch .pad, .hud .slot[class*=bottom] .chip, .replay-bar'
  // The list clips its rows, so protect its visible area and the controls outside it, including Back.
  const kept = '.touch .pad, .hud .chip, .replay-bar, .view .screen > :is(header, .notice, .items, .pinned, button)'
  // Beside a screen the pop-ups are a narrow column, smaller words under their close button; if too tall, the bottom.
  const beside =
    '[&.side_.popup]:flex-col [&.side_.popup]:items-end [&.side_.popup]:py-3 [&.side_.popup]:px-4 [&.side_.popup]:text-[0.7em] [&.side_.close]:order-first'
  /** True when `box` shares any room with one of `others`. */
  const meetsAny = (box: HTMLElement, others: Iterable<Element>): boolean => {
    const at = box.getBoundingClientRect()
    return [...others].some((one) => {
      const r = one.getBoundingClientRect()
      return r.left < at.right && at.left < r.right && r.top < at.bottom && at.top < r.bottom
    })
  }
  function placed(box: HTMLElement) {
    const stage = box.parentElement as HTMLElement
    let [high, tooTall] = [0, '']
    function hold(waits: boolean): void {
      if (waits) stage.style.setProperty('--popups', '0px')
      box.classList.toggle('invisible', waits)
      parts.hold(waits)
    }
    function measure(): void {
      // With no pop-up showing nothing is measured: there is nothing to place, and no room to keep.
      if (box.childElementCount === 0) {
        high = 0
        stage.style.setProperty('--popups', '0px')
        return parts.hold(false)
      }
      if (stage.querySelector('.view .join, .view .personal, .view .lobby')) return hold(true)
      const em = parseFloat(getComputedStyle(stage).fontSize)
      // The pop-ups sit in the safe box, clear of a notch; placed in the stage's own pixels.
      const whole = stage.getBoundingClientRect()
      const at = stage.closest('[data-automata=box]')?.querySelector(`.${safeClass}`)?.getBoundingClientRect() ?? whole
      // A marker can move off its thing. In a short box wait for the whole hint layer to leave.
      if (at.height <= shortBoxHeight && stage.querySelector('.action-hints .bar')) return hold(true)
      const size = { wanted: Math.min(at.width - 1.4 * em, 26 * em), least: 16 * em, gap: 0.7 * em, high }
      const things = Array.from(stage.querySelectorAll(around), (one) => one.getBoundingClientRect())
      // A screen as tall as it is with nothing scrolled, and the pop-ups under it as tall as they were there last.
      const now = `${at.width} ${at.height} ${em} ${box.textContent}`
      const card = tooTall === now ? null : stage.querySelector('.view .screen:not(.panel)')
      const list = card?.querySelector('.items')
      const tall = card && list ? card.clientHeight + list.scrollHeight - list.clientHeight + high + 2 * size.gap : 0
      const place = popupsPlace(at, things, size, card && { ...card.getBoundingClientRect().toJSON(), tall })
      const [left, bottom] = [place.centre + at.left - whole.left, place.bottom + whole.bottom - at.bottom]
      Object.assign(box.style, { left: `${left}px`, width: `${place.width}px`, bottom: `${bottom}px` })
      box.classList.toggle('side', 'side' in place)
      const noRoom = box.offsetHeight + place.bottom + size.gap > at.height
      if (noRoom && card && 'side' in place) return void ((tooTall = now), measure())
      // Try the space under the screen before checking its controls. A waiting pop-up gives that space back.
      high = 'side' in place ? high : box.offsetHeight
      stage.style.setProperty('--popups', `${'side' in place ? 0 : high + bottom + size.gap}px`)
      hold(noRoom || meetsAny(box, stage.querySelectorAll(kept)))
    }
    // Placed again when a pop-up comes or goes, the box or a pop-up changes size, or a control or screen comes, goes or
    // moves; never for what placing them writes (their own box and the stage's `--popups`).
    const sized = new ResizeObserver(measure)
    const ours = ({ type, target }: MutationRecord): boolean =>
      type === 'attributes' && (target === stage || box.contains(target))
    const changed = new MutationObserver((records) => void (records.every(ours) || measure()))
    sized.observe(stage)
    sized.observe(box)
    const watched = { childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class'] }
    changed.observe(stage, { ...watched, subtree: true })
    measure()
    return () => {
      sized.disconnect()
      changed.disconnect()
    }
  }
</script>

{#snippet chip(player: number)}
  <PlayerChip {player} shape={look.playerMarks[player] ?? 'circle'} label={$t('player', { number: player + 1 })} />
{/snippet}
<div data-film="still" class="popups {ui.popups} {beside}" role="status" aria-live="polite" {@attach placed}>
  {#each $network ? [...plain, $network] : plain as popup (popup.id)}
    <div
      data-notice={popup.word}
      class="popup {ui.popup}"
      use:shape={{ corner: look.corners.button }}
      use:enter={'pop'}
    >
      {#if popup.player !== undefined}{@render chip(popup.player)}{/if}
      <span class="lbl {ui.popupLabel}" style:margin-left={popup.player !== undefined ? '-.32em' : undefined}>
        {#if popup.inputs?.['place'] !== undefined}
          {@const [before, after] = $t(popup.word, { player: '\0' }).split('\0')}
          {before}{#if after !== undefined}{@render chip(Number(popup.inputs['place']))}{after}{/if}
        {:else}
          {$t(popup.word, popup.inputs)}
        {/if}
        {#if popup.busy}<Progress />{/if}
      </span>
      {#if popup.action}
        <button
          class="item primary {ui.button({ main: true, small: true }).button}"
          use:shape={{ corner: look.corners.small }}
          onclick={() => parts.press(popup.id)}>{$t(popup.action.label)}</button
        >
      {/if}
      {#if !popup.busy}<button
          class="close {ui.close} {ui.insetFocus}"
          aria-label={$t('close')}
          onclick={() => (popup.id === 0 ? network.set(undefined) : parts.close(popup.id))}>×</button
        >{/if}
    </div>
  {/each}
</div>
