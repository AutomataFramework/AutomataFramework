<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import Progress from '../parts/Progress.svelte'
  import * as ui from '../theme/classes.ts'

  import { band } from '../loading-art/loading-art.ts'
  import Picture from '../loading-art/Picture.svelte'
  let {
    art,
    progress,
    word,
    vars,
    tip,
    look,
  }: {
    art: ReadableAtom<string | undefined>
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
  <Picture {art} {shown} />
  {#if shown}
    <div style={band($art)} class="loading {$art ? '' : ui.loadingBox}">
      <p class={ui.loadingWords}>{$word}</p>
      <Progress value={$progress} label={$word} />
      {#if $tip}
        <p class="tip mt-6 mb-0 mx-0 font-normal text-balance">{$tip}</p>
      {/if}
    </div>
  {/if}
</div>
