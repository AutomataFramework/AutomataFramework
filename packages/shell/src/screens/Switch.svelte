<script lang="ts">
  import { getContext } from 'svelte'
  import RowNote from '../rows/row-notes/RowNote.svelte'
  import { rowNote } from '../frames/shows.ts'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/screen-schemas.ts'
  import * as ui from '../theme/classes.ts'

  let {
    item,
    value,
    onchange,
  }: {
    item:
      | Extract<Item, { type: 'switch' }>
      | { type: 'switch'; id: string; label: string; setting: 'flags'; padLabel?: never }
    value: boolean
    onchange(value: boolean): void
  } = $props()
  const host = getContext<Host>('host')
  const { t, settings, has } = host
  const note = $derived(rowNote(item, $settings))
  const pad = $derived(item.setting === 'buzz' ? $has.canRumblePad : $has.pad)
  const label = $derived($t(item.padLabel && pad ? item.padLabel : item.label))
  const lined = ui.button({ lineUp: true })
</script>

<button
  class="item switch {lined.button}"
  role="switch"
  aria-describedby={note?.id}
  aria-label={label}
  aria-checked={value}
  use:shape={{ corner: host.look.corners.button }}
  onclick={() => onchange(!value)}
>
  <span class:text-muted={note?.muted} class="lbl {lined.label}">{label}</span>
  <span class:text-muted={note?.muted} class="sw {ui.switchSide}">
    <span>{$t(value ? 'on' : 'off')}</span>
    <span class:opacity-40={note?.dim} class="track {ui.track}"><span class="knob {ui.knob}"></span></span>
  </span>
  {#if note}<RowNote id={note.id} words={$t(note.word)} />{/if}
</button>
