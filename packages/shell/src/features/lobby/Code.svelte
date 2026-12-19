<script lang="ts">
  import { getContext, onDestroy } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { insetFocus } from '../theme/classes.ts'
  import { alphabet } from '../online-port/alphabet.ts'
  const { send, t } = getContext<Host>('host')
  let typed = $state('')
  let active = true
  onDestroy(() => {
    active = false
  })
  function input(text: string) {
    if (!active) return
    typed = [...text.toUpperCase()]
      .filter((ch) => alphabet.includes(ch))
      .join('')
      .slice(0, 4)
    if (typed.length === 4) {
      active = false
      send('code-' + typed)
    }
  }
  function key(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      input(typed.slice(0, -1))
    } else if (!event.repeat && event.key.length === 1 && alphabet.includes(event.key.toUpperCase()))
      input(typed + event.key)
  }
  async function paste() {
    try {
      input(await navigator.clipboard.readText())
    } catch {
      const code = window.prompt($t('paste'))
      if (code) input(code)
    }
  }
</script>

<svelte:window onkeydown={key} onpaste={(event) => input(event.clipboardData?.getData('text') ?? '')} />
<section class="screen lobby entry">
  <h1>{$t('joinRoom')}</h1>
  <div class="slots" role="status">
    {#each [0, 1, 2, 3] as index (index)}<b class:next={index === typed.length}>{typed[index] ?? ''}</b>{/each}
  </div>
  <div class="keys">
    {#each [...alphabet] as letter (letter)}
      <button class="item {insetFocus}" class:digit={letter < 'A'} onclick={() => input(typed + letter)}
        >{letter}</button
      >
    {/each}
    <button class="erase {insetFocus}" aria-label={$t('delete')} onclick={() => input(typed.slice(0, -1))}>⌫</button>
  </div>
  <footer>
    <button class={insetFocus} onclick={paste}>{$t('paste')}</button><button
      class={insetFocus}
      onclick={() => send('back')}>‹ {$t('back')}</button
    >
  </footer>
</section>
