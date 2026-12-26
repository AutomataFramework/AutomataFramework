<script lang="ts">
  import type { ReadableAtom } from 'nanostores'
  import { scrollBar } from '../dialogs/scroll-bar.ts'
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
  // words do not fit above it they scroll in their own area, with the list's fade and its 10 px of room.
  const full = {
    card: 'h-full! max-h-none! w-full! justify-center items-center bg-page gap-[clamp(8px,8cqh,1.6em)]! [&>.shape]:hidden',
    words:
      'flex flex-col items-center gap-[inherit] w-[min(100%,26em)] flex-[0_1_auto] min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] box-content p-[10px] -m-[10px] [&>*]:flex-none',
    list: 'w-[min(100%,26em)]! flex-none!',
  }
  // svelte-ignore state_referenced_locally
  const isFull = dialog.full === true
  // Keep both answers whole even in a short frame. Only the words scroll if the larger letters need more lines.
  // On a narrow, short phone, trim the wide spaces in OpenDyslexic so the time and main answer fit.
  const stack = {
    card:
      'short-box:max-h-full! short-box:w-[min(100%,28em)]! short-box:py-[8px]! short-box:gap-[8px]! short-box:px-[12px]!' +
      ' short-box:in-[.readable]:@max-[400px]:[word-spacing:-0.35em]',
    words:
      'flex flex-col gap-[inherit] min-h-0 overflow-y-auto overscroll-contain [&>*]:flex-none p-[6px] -m-[6px]' +
      ' [@container(max-height:270px)]:gap-0 [@container(max-height:270px)]:leading-[1.2]' +
      ' in-[.readable]:[@container(max-height:270px)]:[&_h1]:text-[1em]!',
    list: 'flex-none short-box:gap-[6px]',
    item: 'short-box:min-h-[44px] short-box:py-1 short-box:px-0 short-box:tracking-[-0.02em] [word-spacing:inherit]',
  }
  const stacked = $derived(!isFull && dialog.stack === true)
  const countLook = `count m-0 flex-none text-center font-title font-bold leading-none ${ui.bigTitle} ${short.title}`
</script>

<div
  class={['screen dialog', ui.card, ui.tall, stacked ? stack.card : short.card, isFull && `full ${full.card}`]}
  role="dialog"
  aria-modal="true"
  aria-labelledby={dialog.body === 'addToHome' ? 'automata-home-tip' : 'automata-dialog-title'}
  use:shape={{ corner: look.corners.card }}
  use:enter={'card'}
  use:first
>
  <div
    class={['words', isFull ? full.words : stacked ? stack.words : 'contents', isFull && wordsMore && ui.fades]}
    use:scrollBar={(list) => (wordsMore = list.scrollHeight - list.clientHeight - list.scrollTop > 6)}
  >
    {#if dialog.body !== 'addToHome'}
      <header class="{ui.header} flex flex-col items-center gap-8 {short.header}">
        <h1 id="automata-dialog-title" class="{ui.title} {ui.bigTitle} {short.title} in-[.readable]:leading-[1.3]">
          {say(dialog.title)}
        </h1>
        {#if $count != null}<p class={countLook} aria-hidden="true">{$count}</p>{/if}
      </header>
    {/if}
    {#if dialog.body}<p id={dialog.body === 'addToHome' ? 'automata-home-tip' : undefined} class="text {ui.question}">
        {#if dialog.body === 'addToHome'}
          {@const [before, after] = say(dialog.body).split($t('shareAction'))}
          {before}<span class="whitespace-nowrap"
            ><svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              class="inline size-[1.1em] align-text-bottom"
              fill="none"
              stroke="currentColor"
              stroke-width="2"><path d="M8 9H4v13h16V9h-4M12 15V2m-5 5 5-5 5 5" /></svg
            >{$t('shareAction')}</span
          >{after}
        {:else}{say(dialog.body)}{/if}
      </p>{/if}
    {#if dialog.detail}<p class="detail {ui.question} font-bold! text-words">{say(dialog.detail)}</p>{/if}
  </div>
  <div
    class={['items', ui.list, stacked ? stack.list : short.list, isFull && full.list, more && ui.fades]}
    use:scrollBar={(list) => (more = list.scrollHeight - list.clientHeight - list.scrollTop > 6)}
  >
    {#each dialog.buttons as button (button.id)}
      <button
        class={[
          'item',
          ui.button({ main: button.main === true }).button,
          stacked ? stack.item : short.item,
          { primary: button.main === true },
        ]}
        use:shape={{ corner: look.corners.button, skin: button.main ? 'primary' : undefined }}
        onclick={() => answer(button.id)}>{say(button.label)}</button
      >
    {/each}
  </div>
</div>
