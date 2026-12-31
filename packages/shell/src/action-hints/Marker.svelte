<script lang="ts">
  import { getContext } from 'svelte'
  import { innerWidth } from 'svelte/reactivity/window'
  import type { MarkerPlace } from './markers.ts'
  import type { Host } from '../host/host.ts'
  import type { Face as FaceShape } from './face.ts'
  import Leader from '../hint-layout/Leader.svelte'
  import Face from './Face.svelte'
  import Ring from './Ring.svelte'

  /**
   * The marker on a thing in reach (board 1 of the mockup): filled on the thing the buttons are for, a hollow ring on
   * the others. A ring is pressed to choose its thing; with keys or a pad it fills while Next is held, with a Hold chip
   * where `holdsPlace` puts it.
   */
  type Props = {
    at: MarkerPlace
    size: number
    lit: boolean
    touch: boolean
    label: string
    held: number
    next: FaceShape
    onaim: () => void
    onlift: () => void
  }
  let { at, size, lit, touch, label, held, next, onaim, onlift }: Props = $props()
  const { t } = getContext<Host>('host')
  const hold = $derived(at.hold)
</script>

<span
  class={['marker', lit && 'lit']}
  style:scale={lit && touch ? Math.min(1, (innerWidth.current ?? 1440) / 1440) : null}
  style="left:{at.x}px;top:{at.y}px;width:{lit ? 22 : size}px;height:{lit ? 22 : size}px"
>
  {#if !lit && !touch}<Ring share={held} {size} />{/if}
</span>
{#if !lit || touch}
  <button
    class="marker-hit"
    style="left:{at.hit.left}px;top:{at.hit.top}px;width:{size}px;height:{size}px"
    aria-label={label}
    onpointerdown={onaim}
    onpointerup={onlift}
    onpointercancel={onlift}
  ></button>
{/if}
{#if !touch && !lit}
  {#if hold}<Leader {at} {hold} radius={size / 2} />{/if}
  <button
    class={['hold-size', hold && 'hop']}
    style={hold ? `left:${hold.left}px;top:${hold.top}px` : 'visibility:hidden;left:0;top:0'}
    onpointerdown={onaim}
    onpointerup={onlift}><Face face={next} />{$t('hintHold')}</button
  >
{/if}

<style>
  .marker {
    position: absolute;
    translate: -50% -50%;
    padding: 0;
    border: 4px solid var(--page);
    border-radius: 50%;
    background: transparent;
    box-shadow: 0 0 0 2px var(--words);
    z-index: 1;
  }
  .marker-hit {
    position: absolute;
    background: transparent;
    border: none;
    padding: 0;
    pointer-events: auto;
    touch-action: none;
    cursor: pointer;
  }
  /* Drawn above a neighbour's bigger ring, so the dot that says which thing the buttons are for is never covered. */
  .lit {
    z-index: 2;
    border: 0;
    background: var(--page);
    outline: 3px solid var(--words);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
  }
  .hold-size {
    width: max-content;
    position: absolute;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
    padding: 2px 10px 2px 6px;
    border: 0;
    border-radius: 999px;
    background: var(--page);
    color: var(--muted);
    font: inherit;
    font-size: 0.8em;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: auto;
    touch-action: none;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  }
</style>
