<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import Progress from '../parts/Progress.svelte'
  import * as ui from '../theme/classes.ts'

  /**
   * The loading screen: the game's files arriving, as a bar. It waits 300 ms before it shows, so a quick load never
   * flashes it.
   */
  let { progress, word, vars }: { progress: ReadableAtom<number>; word: string; vars: string } = $props()
  let shown = $state(false)
  $effect(() => {
    const timer = setTimeout(() => (shown = true), 300)
    return () => clearTimeout(timer)
  })
</script>

<div class="automata-shell automata-loading {ui.loading}" style={vars}>
  {#if shown}
    <div class="loading {ui.loadingBox}">
      <p class={ui.loadingWords}>{word}</p>
      <Progress value={$progress} label={word} />
    </div>
  {/if}
</div>
