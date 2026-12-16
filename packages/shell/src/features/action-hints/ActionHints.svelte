<script lang="ts">
  import { getContext } from 'svelte'
  import { type Hint, nextHoldTicks } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  import type { Rect } from '../touch-places/places.ts'
  import { holdsPlace } from '../hint-hold/hold.ts'
  import { type BarPlace, barPlace, keyHeight, markerPlace, touchHeight } from '../hint-place/place.ts'
  import { measure } from '../hint-place/measure.ts'
  import { hintsReader } from '../hint-list/reader.ts'
  import { type Named, named, spoken, thingsOf } from '../hint-list/things.ts'
  import { type Tap, send, tapOn, tapStep } from '../hint-list/tap.ts'
  import { faceOf } from '../hint-look/face.ts'
  import Face from '../hint-look/Face.svelte'
  import Marker from '../hint-look/Marker.svelte'
  import Ring from '../hint-look/Ring.svelte'

  /**
   * A thing you can use (step 10a, board 1 of the mockup): a marker on each thing in reach, filled on the one the
   * buttons are for, and its actions as buttons by the right thumb. A tap is `next` presses then `use` (`tap.ts`); keys
   * and pads press `use` and `next` themselves. The game never learns where the bar was, so a play replays anywhere.
   */
  let { touch }: { touch: boolean } = $props()
  const host = getContext<Host>('host')
  const { t, controls, usingPad } = host
  const read = hintsReader(host.hints)
  let list = $state<Hint[]>([])
  let held = $state(0)
  let place = $state<BarPlace>()
  let markers = $state<{ x: number; y: number; hold: Rect | undefined }[]>([])
  /** The thing last named aloud, so the light moving inside it reads one word (`things.ts`). */
  let heard = $state<Named>()
  let box: HTMLElement | undefined = $state()
  let tap: Tap | undefined
  const reach = $derived(thingsOf(list))
  const thing = $derived(reach.things[reach.litThing])
  const faceFor = (id: string) =>
    faceOf(
      $controls.find((row) => row.id === id),
      $usingPad,
    )
  const ringSize = $derived(touch ? 44 : 22)
  /** A button's box, or off the screen (still measured) when it is not in the group shown. */
  const at = (rect: { left: number; top: number; bottom: number } | undefined): string =>
    rect ? `left:${rect.left}px;top:${rect.top}px;height:${rect.bottom - rect.top}px` : 'left:-9999px;visibility:hidden'

  /** The newest list, the tap carried on, and every box measured where it is drawn now. */
  function frame(): void {
    const now = read()
    if (now.list !== list) list = now.list
    heard = named(reach, heard)
    held = now.nextHeld
    if (tap) {
      const step = tapStep(tap, now.tick, now.list)
      tap = step.tap
      send(step.press, host.touchInput)
    }
    if (!box) return
    const { safe, pads, controls: boxes, chips, widths, more, next, hold } = measure(box)
    const picture = { left: 0, top: 0, right: safe.width, bottom: safe.height }
    const half = ringSize / 2
    const ringOf = ({ x, y }: { x: number; y: number }): Rect => ({
      left: x - half,
      top: y - half,
      right: x + half,
      bottom: y + half,
    })
    const spots = reach.things.map((one) => {
      const [x, y] = now.toPage(one.at)
      return markerPlace({ x: x - safe.left, y: y - safe.top }, ringSize, picture, chips)
    })
    const rings = spots.map(ringOf)
    const holdsAt = holdsPlace(spots, reach.litThing, ringSize, hold, picture, chips)
    markers = spots.map(({ x, y }, index) => ({ x, y, hold: holdsAt[index] }))
    // The bar keeps clear of the markers and their Hold chips too, so it never covers a thing you can use.
    const holds = touch ? [] : holdsAt.filter((one) => one !== undefined)
    const others = [...chips, ...rings, ...holds]
    place = barPlace({ box: safe, controls: boxes, others, touch, widths, lit: reach.litHere, more, next })
    // The touch buttons under a bar that has no room anywhere else hide, and take no touch, while it shows.
    for (const [index, pad] of pads.entries()) pad.style.visibility = place.hidden.includes(index) ? 'hidden' : ''
  }
  $effect(() => {
    let id = requestAnimationFrame(function each() {
      frame()
      id = requestAnimationFrame(each)
    })
    return () => {
      cancelAnimationFrame(id)
      for (const pad of document.querySelectorAll<HTMLElement>('.touch .pad')) pad.style.visibility = ''
    }
  })

  /** A tap or a click aimed at `one`: `use` follows once it is lit, unless it only chooses (a ring, "..."). */
  function aim(one: Hint | undefined, use: boolean): void {
    if (!one || tap) return
    tap = tapOn(one, use)
  }
  const lift = (): void => void (tap && (tap = { ...tap, finger: false }))
  /** The first hint past the group shown, round to the first: what "..." lights. */
  const pastGroup = (): Hint | undefined =>
    place ? (thing?.hints[place.from + place.count] ?? thing?.hints[0]) : undefined
  const hand =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4.5A5.5 5.5 0 0 1 12.5 21h-1a5.5 5.5 0 0 1-4.6-2.5L4.5 14.8a1.5 1.5 0 0 1 2.5-1.6L9 15"/></svg>'
</script>

<!-- The words a screen reader hears stay mounted, empty, so their first words are read when a thing shows; they are
     not drawn. The rest is nothing at all while no thing is in reach (no-hud.spec.ts: nothing over the game). -->
<p class="hint-words sr-only" aria-live="polite">{spoken(reach, $t, heard)}</p>
{#if list.length > 0}<div class={['action-hints', touch && 'hint-touch']} bind:this={box}>
    {#each reach.things as one, index (`${one.at.x},${one.at.y}`)}
      {#if markers[index]}
        <Marker
          at={markers[index]}
          hold={markers[index].hold}
          size={ringSize}
          lit={index === reach.litThing}
          {touch}
          label={one.name ? $t(one.name) : $t(one.hints[0]?.label ?? '')}
          held={Math.min(1, held / nextHoldTicks)}
          next={faceFor('next')}
          onaim={() => aim(one.hints[0], false)}
          onlift={lift}
        />
      {/if}
    {/each}
    {#if thing}
      <div class="bar" role="group" aria-label={thing.name ? $t(thing.name) : undefined}>
        {#each thing.hints as one, index (index)}
          {@const shown = place && index >= place.from && index < place.from + place.count}
          {@const lit = index === reach.litHere}
          <button
            class={['act', lit && 'lit']}
            style={at(shown ? place?.buttons[index - (place?.from ?? 0)] : undefined)}
            style:min-height="{touch ? touchHeight : keyHeight}px"
            tabindex={shown ? undefined : -1}
            aria-hidden={shown ? undefined : true}
            aria-pressed={!touch ? lit : undefined}
            aria-label={one.hold === undefined ? $t(one.label) : `${$t('hintHold')} ${$t(one.label)}`}
            onpointerdown={() => aim(one, true)}
            onpointerup={lift}
            onpointercancel={lift}
          >
            {#if one.hold !== undefined}
              <span class="ringed"
                ><Ring share={one.hold} size={34} />{#if touch}{@html hand}{:else if lit}<Face
                    face={faceFor('use')}
                  />{/if}</span
              ><small>{$t('hintHold')}</small>
            {:else if lit && !touch}<Face face={faceFor('use')} />{/if}
            <span>{$t(one.label)}</span>
          </button>
        {/each}
        {#if touch}
          <button
            class="more"
            style={at(place?.extra)}
            style:min-height="{touchHeight}px"
            aria-label={$t('more')}
            onpointerdown={() => aim(pastGroup(), false)}
            onpointerup={lift}
            ><svg width="28" height="8" viewBox="0 0 28 8" fill="currentColor" aria-hidden="true"
              ><circle cx="4" cy="4" r="3.5" /><circle cx="14" cy="4" r="3.5" /><circle cx="24" cy="4" r="3.5" /></svg
            ></button
          >
        {:else if list.length > 1}
          <button class="next" style={at(place?.extra)} onclick={() => send('next', host.touchInput)}
            ><Face face={faceFor('next')} />{$t('hintNext')}</button
          >
        {/if}
      </div>
    {/if}
  </div>{/if}

<style>
  /* Drawn in the page, no picture or font file: the pills by the thumb (board 1 of the mockup). */
  .action-hints {
    position: absolute;
    inset: var(--safe-top, 0px) var(--safe-right, 0px) var(--safe-bottom, 0px) var(--safe-left, 0px);
    pointer-events: none;
  }
  button {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 0 14px 0 6px;
    border: 0;
    border-radius: 999px;
    background: var(--page);
    color: var(--words);
    font: inherit;
    font-weight: 700;
    white-space: nowrap;
    pointer-events: auto;
    touch-action: none;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  }
  .act:not(.lit) {
    padding-left: 14px;
    background: var(--line);
    box-shadow: none;
  }
  .hint-touch .act,
  .more {
    min-width: 88px;
    justify-content: center;
    padding: 0 18px;
    background: var(--page);
    outline: 2px solid var(--words);
  }
  .more {
    color: var(--muted);
  }
  .next {
    min-height: 32px;
    padding: 2px 10px 2px 6px;
    font-size: 0.8em;
    font-weight: 600;
    color: var(--muted);
  }
  small {
    font-size: 0.8em;
    font-weight: 500;
    color: var(--muted);
  }
  .ringed {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    height: 34px;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
