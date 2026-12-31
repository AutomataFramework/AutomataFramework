<script lang="ts">
  import { getContext } from 'svelte'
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
  class={['marker', lit && 'lit', touch && 'touch-marker']}
  style="left:{at.x}px;top:{at.y}px"
  style:width={lit ? null : `${size}px`}
  style:height={lit ? null : `${size}px`}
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
    --dot-unit: 1px;
    width: calc(22 * var(--dot-unit));
    height: calc(22 * var(--dot-unit));
    z-index: 2;
    border: 0;
    background: var(--page);
    outline: calc(3 * var(--dot-unit)) solid var(--words);
    box-shadow: 0 calc(2 * var(--dot-unit)) calc(8 * var(--dot-unit)) rgba(0, 0, 0, 0.6);
  }
  .lit.touch-marker {
    --dot-unit: min(1px, 100vw / 1440);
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
