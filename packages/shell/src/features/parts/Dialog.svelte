<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Look } from '../theme/default.ts'
  import type { Dialog, Words } from './parts.ts'
  import * as ui from '../theme/classes.ts'

  /** A question in a card the player must answer: its title, its line, and a button for each answer. */
  let {
    dialog,
    t,
    look,
    answer,
  }: {
    dialog: Dialog
    t: ReadableAtom<(name: string) => string>
    look: Look
    answer(id: string): void
  } = $props()
  const count = $derived(dialog.count)
  const say = (words: Words): string => {
    const translate = $t
    return typeof words === 'function' ? words() : translate(words)
  }

  // The main answer takes the focus as the dialog opens, a frame late, so the key that opened it does not answer it too;
  // arrows pressed before then put it inside already. The words read aloud are set once: read, they are not set again.
  function first(node: HTMLElement) {
    if (dialog.spoken) node.dataset.spoken = say(dialog.spoken)
    requestAnimationFrame(() => {
      if (!node.contains(document.activeElement)) node.querySelector<HTMLElement>('button.primary, button')?.focus()
    })
  }

  // If the answers (or a full dialog's words) still do not all fit, the last 2.2em fades while more is hidden below, as
  // a screen's list does.
  let more = $state(false)
  let wordsMore = $state(false)
  function fade(node: HTMLElement, hidden: (on: boolean) => void) {
    const check = (): void => hidden(node.scrollHeight - node.clientHeight - node.scrollTop > 6)
    node.addEventListener('scroll', check)
    const watcher = new ResizeObserver(check)
    watcher.observe(node)
    check()
    return {
      destroy(): void {
        node.removeEventListener('scroll', check)
        watcher.disconnect()
      },
    }
  }
  // In a short box (a phone held sideways, a game in a small frame) the card comes in, the title and count are smaller
  // on one line (`ui.smallTitle`'s size; Tailwind needs it written out), and the answers are 44 px rows side by side, as
  // a screen's rows are in a short box, under each other when the box is too narrow for two.
  const short = {
    card: 'short-box:max-h-full short-box:gap-3 short-box:pt-6 short-box:pb-6',
    header: 'short-box:flex-row short-box:items-baseline short-box:justify-center short-box:gap-x-6',
    title: 'short-box:text-[length:min(1.3em,7cqw)]',
    list: 'short-box:flex-row short-box:flex-wrap short-box:gap-3',
    item: 'short-box:flex-[1_1_9em] short-box:min-h-[44px] short-box:py-1',
  }
  // A full dialog is a page that fills the box in the card's colour (a start-up page, as the splash is): no outline,
  // corners or shadow. Its words and buttons sit in the middle, at most 26em wide. The button is always whole: when the
  // words do not fit above it they scroll in their own area, with the list's fade and its 10 px of room. In any other
  // dialog the words' wrapper is `display: contents`, so nothing there moves.
  const full = {
    card: 'h-full! max-h-none! w-full! justify-center items-center bg-page gap-[clamp(8px,8cqh,1.6em)]! [&>.shape]:hidden',
    words:
      'flex flex-col items-center gap-[inherit] w-[min(100%,26em)] flex-[0_1_auto] min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] box-content p-[10px] -m-[10px] [&>*]:flex-none',
    list: 'w-[min(100%,26em)]! flex-none!',
  }
  // svelte-ignore state_referenced_locally
  const isFull = dialog.full === true
  const countLook = `count m-0 flex-none text-center font-title font-bold leading-none ${ui.bigTitle} ${short.title}`
</script>

<div
  class={['screen dialog', ui.card, ui.tall, short.card, isFull && `full ${full.card}`]}
  role="dialog"
  aria-modal="true"
  aria-labelledby="automata-dialog-title"
  use:shape={{ corner: look.corners.card }}
  use:enter={'card'}
  use:first
>
  <div
    class={['words', isFull ? full.words : 'contents', isFull && wordsMore && ui.fades]}
    use:fade={(on) => (wordsMore = on)}
  >
    <header class="{ui.header} flex flex-col items-center gap-8 {short.header}">
      <h1 id="automata-dialog-title" class="{ui.title} {ui.bigTitle} {short.title} in-[.readable]:leading-[1.3]">
        {say(dialog.title)}
      </h1>
      {#if $count != null}<p class={countLook} aria-hidden="true">{$count}</p>{/if}
    </header>
    {#if dialog.body}<p class="text {ui.question}">{say(dialog.body)}</p>{/if}
  </div>
  <div class={['items', ui.list, short.list, isFull && full.list, more && ui.fades]} use:fade={(on) => (more = on)}>
    {#each dialog.buttons as button (button.id)}
      <button
        class={[
          'item',
          ui.button({ main: button.main === true }).button,
          short.item,
          { primary: button.main === true },
        ]}
        use:shape={{ corner: look.corners.button }}
        onclick={() => answer(button.id)}>{say(button.label)}</button
      >
    {/each}
  </div>
</div>
