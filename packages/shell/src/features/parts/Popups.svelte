<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Parts } from './parts.ts'
  import { popupsPlace } from './place.ts'
  import * as ui from '../theme/classes.ts'
  import { safeClass } from '../safe-box/safe-box.ts'

  /** The pop-up messages, newest at the bottom, at the bottom middle of the game: over no title, control or button. */
  type Props = { parts: Parts; t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>; look: Look }
  let { parts, t, look }: Props = $props()
  // svelte-ignore state_referenced_locally
  const { popups } = parts
  // Controls come, go and move under a pop-up, so its place is found each frame. A screen keeps `--popups` free below.
  const around = '.touch .pad, .hud .slot[class*=bottom] .chip'
  // What a pop-up in play may never cover, wherever it is placed: every control and HUD chip, Pause among them.
  const kept = '.touch .pad, .hud .chip'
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
    let frame = requestAnimationFrame(function measure() {
      const em = parseFloat(getComputedStyle(stage).fontSize)
      // The pop-ups sit in the safe box, clear of a notch; placed in the stage's own pixels.
      const whole = stage.getBoundingClientRect()
      const at = stage.closest('[data-automata=box]')?.querySelector(`.${safeClass}`)?.getBoundingClientRect() ?? whole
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
      const noRoom = 'side' in place && box.offsetHeight > at.height - 2 * size.gap
      if (noRoom && card) return void ((tooTall = now), measure())
      // No room in play without meeting a control or a HUD chip, Pause too, in any place (step 10c, design round I1):
      // the pop-ups wait, held, for the next screen.
      const waits = !card && (noRoom || meetsAny(box, stage.querySelectorAll(kept)))
      box.classList.toggle('invisible', waits)
      parts.hold(waits)
      high = 'side' in place ? high : box.childElementCount && box.offsetHeight
      stage.style.setProperty('--popups', `${'side' in place ? 0 : high && high + bottom + size.gap}px`)
      frame = requestAnimationFrame(measure)
    })
    return () => cancelAnimationFrame(frame)
  }
</script>

<div class="popups {ui.popups} {beside}" role="status" aria-live="polite" {@attach placed}>
  {#each $popups as popup (popup.id)}
    <div class="popup {ui.popup}" use:shape={{ corner: look.corners.button }} use:enter={'pop'}>
      <span class="lbl flex-auto">{$t(popup.word, popup.inputs)}</span>
      {#if popup.action}
        <button
          class="item primary {ui.button({ main: true, small: true }).button}"
          use:shape={{ corner: look.corners.small }}
          onclick={() => parts.press(popup.id)}>{$t(popup.action.label)}</button
        >
      {/if}
      <button class="close {ui.close}" aria-label={$t('close')} onclick={() => parts.close(popup.id)}>×</button>
    </div>
  {/each}
</div>
