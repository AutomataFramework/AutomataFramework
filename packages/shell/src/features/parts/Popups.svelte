<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Parts } from './parts.ts'
  import * as ui from '../theme/classes.ts'

  /** The pop-up messages, newest at the bottom, over the game and the screens. */
  let {
    parts,
    t,
    look,
  }: { parts: Parts; t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>; look: Look } =
    $props()
  // svelte-ignore state_referenced_locally
  const { popups } = parts
</script>

<div class="popups {ui.popups}" role="status" aria-live="polite">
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
