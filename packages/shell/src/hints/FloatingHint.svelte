<script lang="ts">
  import type { Snippet } from 'svelte'
  let { box, children }: { box: HTMLElement; children: Snippet } = $props()

  /** Until the first press (`waiting`) the hint floats in `box`, read with "Tap to try"; the strip is blank (D7). */
  function inBox(bar: HTMLElement) {
    box.append(bar)
    box.querySelector('.automata-press-to-start')?.setAttribute('aria-describedby', bar.id)
    return { destroy: () => bar.remove() }
  }
</script>

<div id="automata-floating-hint" class="automata-floating-hint" use:inBox role="note">
  <i aria-hidden="true"></i>{@render children()}
</div>

<style>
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
  .automata-floating-hint:has(:global(.hint + .hint)) {
    width: max-content;
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 4px;
    border-radius: 24px;
  }
  .automata-floating-hint :global(.hint) {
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
</style>
