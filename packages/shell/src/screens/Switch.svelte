<script lang="ts">
  import SwitchTrack from '../controls/SwitchTrack.svelte'
  import { getContext } from 'svelte'
  import RowNote from '../rows/row-notes/RowNote.svelte'
  import { rowNote } from '../frames/shows.ts'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/screen-schemas.ts'
  import type { FlagSwitch } from '../lobby/menu.ts'
  import * as ui from '../theme/classes.ts'

  let { item }: { item: Extract<Item, { type: 'switch' }> | FlagSwitch } = $props()
  const host = getContext<Host>('host')
  const { t, settings, has } = host
  const value = $derived(
    item.setting === 'flags' ? ($settings.flags?.[item.id] ?? item.default) : ($settings[item.setting] as boolean),
  )
  function toggle() {
    if (item.setting === 'flags') host.set('flags', { ...$settings.flags, [item.id]: !value })
    else host.set(item.setting, !value as never)
  }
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
  onclick={toggle}
>
  <span class:text-muted={note?.muted} class="lbl {lined.label}">{label}</span>
  <span class:text-muted={note?.muted} class="sw {ui.switchSide}">
    <span>{$t(value ? 'on' : 'off')}</span>
    <SwitchTrack dim={note?.dim} />
  </span>
  {#if note}<RowNote id={note.id} words={$t(note.word)} />{/if}
</button>
