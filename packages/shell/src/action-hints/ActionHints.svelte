<script lang="ts">
  import { interaction, type Offer } from '../touch-arc/roles.ts'
  import HintButton from './hint-button/HintButton.svelte'
  import { getContext } from 'svelte'
  import { type Hint, nextHoldTicks } from '@automataframework/core'
  import type { Host } from '../host/host.ts'
  import { type MarkerPlace, around, hitBoxes, markerSpots } from './markers.ts'
  import { holdsPlace } from '../hint-layout/hold.ts'
  import { type BarPlace, barPlace, keyHeight, touchHeight } from '../hint-layout/place.ts'
  import { measure } from '../hint-layout/measure.ts'
  import { hintsReader } from '../hint-layout/reader.ts'
  import { type Named, named, placeKey, spoken, thingsOf } from '../hint-layout/things.ts'
  import { type Tap, send, tapOn, tapStep } from '../hint-layout/tap.ts'
  import { faceOf } from './face.ts'
  import Face from './Face.svelte'
  import Marker from './Marker.svelte'
  import Ring from './Ring.svelte'

  /**
   * A thing you can use (step 10a, board 1 of the mockup): a marker on each thing in reach, filled on the one the
   * buttons are for, and its actions as buttons by the right thumb. A tap is `next` presses then `use` (`tap.ts`); keys
   * and pads press `use` and `next` themselves. The game never learns where the bar was, so a play replays anywhere.
   */
  let { touch, offer = $bindable() }: { touch: boolean; offer: Offer | undefined } = $props()
  const host = getContext<Host>('host')
  const { t, controls, usingPad } = host
  const read = hintsReader(host.hints)
  let list = $state<Hint[]>([])
  let held = $state(0)
  let place = $state<BarPlace>()
  let markers = $state<MarkerPlace[]>([])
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
  // Games with Next keep their stable row even when only one choice is in reach.
  const cycling = $derived($controls.some((row) => row.id === 'next'))
  const ringSize = $derived(touch ? 44 : 22)
  /** A button's box, or off the screen (still measured) when it is not in the group shown. */
  const at = (rect: { left: number; top: number; bottom: number } | undefined): string =>
    rect ? `left:${rect.left}px;top:${rect.top}px;height:${rect.bottom - rect.top}px` : 'left:-9999px;visibility:hidden'

  /** The newest list, the tap carried on, and every box measured where it is drawn now. */
  function frame(): void {
    const now = read()
    if (now.list !== list) {
      list = now.list
      offer = !cycling && list.length === 1 && list[0]?.hold === undefined ? interaction(list) : undefined
    }
    heard = named(reach, heard)
    held = now.nextHeld
    if (tap) {
      const step = tapStep(tap, now.tick, now.list)
      tap = step.tap
      send(step.press, host.touchInput)
    }
    if (!box) {
      if (place?.hidden.length) {
        for (const pad of document.querySelectorAll<HTMLElement>('.touch .pad')) pad.style.visibility = ''
        place = undefined
      }
      return
    }
    const { safe, pads, controls: boxes, chips, widths, next, hold } = measure(box)
    const picture = { left: 0, top: 0, right: safe.width, bottom: safe.height }
    const spots = markerSpots(reach, now.toPage, safe, ringSize, picture, chips)
    const rings = spots.map((spot) => around(spot, ringSize / 2))
    const hits = touch ? hitBoxes(spots, ringSize, picture) : rings
    const others = [...chips, ...rings, ...(touch ? hits : [])]
    place = barPlace({
      box: safe,
      controls: boxes,
      others,
      touch,
      widths,
      lit: reach.litHere,
      row: host.actionRow.read(),
      next,
    })
    const blocked = [...chips, ...place.buttons]
    if (place.extra) blocked.push(place.extra)
    const holds = touch
      ? []
      : holdsPlace(
          spots,
          spots.findIndex((spot) => spot.index === reach.litThing),
          ringSize,
          hold,
          picture,
          blocked,
        )
    const nextMarkers: MarkerPlace[] = []
    spots.forEach(({ x, y, index }, order) => {
      nextMarkers[index] = { x, y, hit: hits[order]!, hold: holds[order] }
    })
    markers = nextMarkers
    // The touch buttons under a bar that has no room anywhere else hide, and take no touch, while it shows.
    for (const [index, pad] of pads.entries()) pad.style.visibility = place.hidden.includes(index) ? 'hidden' : ''
  }
  $effect(() => {
    let id = requestAnimationFrame(function each() {
      frame()
      id = requestAnimationFrame(each)
    })
    return () => {
      offer = undefined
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
  function observe(node: HTMLElement) {
    const observer = new ResizeObserver(host.actionRow.update)
    observer.observe(node.closest('.act-measure')!)
    return {
      destroy() {
        observer.disconnect()
      },
    }
  }
  const hand =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V12m0-1a1.5 1.5 0 0 1 3 0v4.5A5.5 5.5 0 0 1 12.5 21h-1a5.5 5.5 0 0 1-4.6-2.5L4.5 14.8a1.5 1.5 0 0 1 2.5-1.6L9 15"/></svg>'
</script>

<!-- The words a screen reader hears stay mounted, empty, so their first words are read when a thing shows; they are
     not drawn. Only the hidden touch measure remains beside them when nothing is in reach. -->
<p class="hint-words sr-only" aria-live="polite">{spoken(reach, $t, heard)}</p>
{#if list.length > 0}<div class={['action-hints', touch && 'hint-touch']} bind:this={box}>
    {#each reach.things as one, index (placeKey(one.at))}
      {#if markers[index]}
        <Marker
          at={markers[index]}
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
    {#if thing && !offer}
      <div class="bar" role="group" aria-label={thing.name ? $t(thing.name) : undefined}>
        {#each thing.hints as one, index (index)}
          {@const shown = place && index >= place.from && index < place.from + place.count}
          {@const lit = index === reach.litHere}
          <HintButton
            class={['act', lit && 'lit']}
            style={at(shown ? place?.buttons[index - (place?.from ?? 0)] : undefined) +
              `;min-height:${touch ? touchHeight : keyHeight}px`}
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
                ><Ring share={one.hold} size={touch ? 26 : 34} />{#if touch}{@html hand}{:else if lit}<Face
                    face={faceFor('use')}
                  />{/if}</span
              >{#if !touch}<small>{$t('hintHold')}</small>{/if}
            {:else if lit && !touch}<Face face={faceFor('use')} />{/if}
            <span class="label">{$t(one.label)}</span>
          </HintButton>
        {/each}
        {#if touch}
          <HintButton
            class="more"
            style={at(place?.extra) + `;min-height:${touchHeight}px`}
            aria-label={$t('more')}
            onpointerdown={() => aim(pastGroup(), false)}
            onpointerup={lift}
            ><svg width="28" height="8" viewBox="0 0 28 8" fill="currentColor" aria-hidden="true"
              ><circle cx="4" cy="4" r="3.5" /><circle cx="14" cy="4" r="3.5" /><circle cx="24" cy="4" r="3.5" /></svg
            ></HintButton
          >
        {:else if list.length > 1}
          <HintButton class="next" style={at(place?.extra)} onclick={() => send('next', host.touchInput)}
            ><Face face={faceFor('next')} />{$t('hintNext')}</HintButton
          >
        {/if}
      </div>
    {/if}
  </div>{/if}

{#if touch && $controls.some((control) => control.id === 'use')}
  <div class="action-hints hint-touch measure" aria-hidden="true">
    <HintButton class="act act-measure" aria-hidden="true" tabindex={-1} style="min-height:{touchHeight}px"
      ><span use:observe>Ww<br />Ww</span></HintButton
    >
  </div>
{/if}

<style>
  /* Drawn in the page, no picture or font file: the pills by the thumb (board 1 of the mockup). */
  .action-hints {
    position: absolute;
    inset: var(--safe-top, 0px) var(--safe-right, 0px) var(--safe-bottom, 0px) var(--safe-left, 0px);
    pointer-events: none;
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
  .hint-touch .ringed {
    width: 26px;
    height: 26px;
    margin-inline: -12px -5px;
  }
  .hint-touch .ringed + .label {
    margin-right: -10px;
  }
  .sr-only {
    position: absolute;
    inset: 0;
    margin: 0;
    width: auto;
    height: auto;
    white-space: normal;
    overflow: visible;
    pointer-events: none;
    clip-path: inset(50%);
  }
</style>
