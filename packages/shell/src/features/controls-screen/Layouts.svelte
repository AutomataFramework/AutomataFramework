<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import { enter } from '../theme/moves.ts'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'
  import { padName, stickWayWord } from '../remap/remap.ts'
  import { padPicture } from '../controls-banner/pad-pictures.ts'

  const host = getContext<Host>('host')
  const { t, has, layoutInUse, usingPad } = host
  /** Where the page has no keys, a layout that changes only keys is no use, so it is left out. */
  const shown = $derived(host.layouts.filter((layout) => $has.keys || !layout.keysOnly))
  // It opens on the layout in use.
  const openedOn = host.layouts.filter((layout) => host.has.get().keys || !layout.keysOnly)
  let at = $state(
    Math.max(
      0,
      openedOn.findIndex((layout) => layout.id === layoutInUse.get()),
    ),
  )
  const index = $derived(Math.min(at, Math.max(0, shown.length - 1)))
  const layout = $derived(shown[index])
  const inUse = $derived(layout?.id === $layoutInUse)
  const flip = (by: number): void => void (at = (index + by + shown.length) % shown.length)
  /** Left and right flip the layouts while the focus is on an arrow. */
  const arrows = (event: KeyboardEvent): void => {
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (by === 0) return
    event.preventDefault()
    event.stopPropagation()
    flip(by)
  }
  const plainButton = ui.button({ main: true })
  /** A pad input in words, as the strip names it: "A", "Left stick", "Left stick up"; else "Pad 13". */
  const padWord = (input: string): string => {
    const word = padPicture(input)?.word ?? stickWayWord(input)
    return word ? $t(word) : padName(input)
  }
  /** A preview row's caps: its pad inputs in words once a pad was used, else its keys where the page has keys. */
  const capsOf = (row: (typeof shown)[number]['preview'][number]): string[] => {
    if ($usingPad) return row.pad.map((input) => padWord(input))
    return $has.keys ? row.keys : []
  }
</script>

{#if layout}
  <div class="item layouts flex flex-col gap-6 {ui.setting}" use:shape={{ corner: host.look.corners.button }}>
    <div class="flex w-full items-center gap-6">
      <button
        class="step {ui.step}"
        aria-label={$t('previousLayout')}
        use:shape={{ corner: host.look.corners.small }}
        onclick={() => flip(-1)}
        onkeydown={arrows}>‹</button
      >
      <span class="name flex-1 text-center font-semibold">{$t(layout.label)}</span>
      <button
        class="step {ui.step}"
        aria-label={$t('nextLayout')}
        use:shape={{ corner: host.look.corners.small }}
        onclick={() => flip(1)}
        onkeydown={arrows}>›</button
      >
    </div>
    <div class="dots flex w-full justify-center gap-3" aria-hidden="true">
      {#each shown as one, i (one.id)}
        <span class="dot {ui.pip(i === index)}"></span>
      {/each}
    </div>
    {#key layout.id}
      <div class="w-full" use:enter={'fade'}>
        {#if layout.says}<p class="says {ui.words}">{$t(layout.says)}</p>{/if}
        <div class="preview mt-4 flex flex-col gap-2">
          {#each layout.preview as row (row.id)}
            <div class="flex items-center justify-between gap-4">
              <span>{$t(row.label)}{row.tap ? ` · ${$t('holdTap')}` : ''}</span>
              <span class="flex flex-wrap justify-end gap-2">
                {#each capsOf(row) as cap, k (k)}
                  <span class="key {ui.small}">{cap}</span>
                {/each}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/key}
    <button
      class="use w-full {plainButton.button}"
      aria-disabled={inUse}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => inUse || host.useLayout(layout.id)}
    >
      <span class="lbl {plainButton.label}">{$t(inUse ? 'inUse' : 'useLayout')}</span>
    </button>
  </div>
{/if}
