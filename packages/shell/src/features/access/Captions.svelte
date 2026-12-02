<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import type { Caption } from './access.ts'
  import * as ui from '../theme/classes.ts'

  /** A game's cues as words, low in the middle of the stage, with an arrow for the side a cue came from. */
  let { captions }: { captions: ReadableAtom<Caption[]> } = $props()
</script>

<div class="captions {ui.captions}" role="status" aria-live="polite">
  {#each $captions as caption (caption.id)}
    <p class="caption {ui.caption}">
      {#if caption.side === 'left'}<span aria-hidden="true">←</span>{/if}
      <span>{caption.words}</span>
      {#if caption.side === 'right'}<span aria-hidden="true">→</span>{/if}
    </p>
  {/each}
</div>
