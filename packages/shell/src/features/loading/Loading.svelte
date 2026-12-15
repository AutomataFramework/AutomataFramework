<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import Progress from '../parts/Progress.svelte'
  import * as ui from '../theme/classes.ts'

  /**
   * The loading screen: the game's files arriving, as a bar, and one of the game's tips under it once its page file is
   * read. It waits 300 ms before it shows, so a quick load never flashes it.
   */
  let {
    progress,
    word,
    vars,
    tip,
    look,
  }: {
    progress: ReadableAtom<number>
    word: ReadableAtom<string>
    vars: string
    tip: ReadableAtom<string>
    look: ReadableAtom<string>
  } = $props()
  let shown = $state(false)
  $effect(() => {
    const timer = setTimeout(() => (shown = true), 300)
    return () => clearTimeout(timer)
  })
</script>

<div
  class="automata-shell automata-loading {ui.loading} [&:not(:lang(ja),:lang(zh))]:[word-break:keep-all]"
  style="{vars};{$look}"
>
  {#if shown}
    <div class="loading {ui.loadingBox}">
      <p class={ui.loadingWords}>{$word}</p>
      <Progress value={$progress} label={$word} />
      {#if $tip}
        <!-- Lighter words, lines of even length, never cut mid-word. -->
        <p class="tip mt-6 mb-0 mx-0 font-normal text-balance">{$tip}</p>
      {/if}
    </div>
  {/if}
</div>
