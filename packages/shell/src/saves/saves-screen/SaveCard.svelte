<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../../theme/shape.ts'
  import * as ui from '../../theme/classes.ts'
  import type { Host, SaveRow } from '../../host/host.ts'
  import { plays, savedWhen } from './saves-screen.ts'
  import { playedWords } from './played.ts'

  /**
   * One save card (owner, D2: a row, the picture on the left): the picture or a dashed box, the save's name, one small
   * line with the game's details and the play time, then when it was saved. On "Your saves" (`saving` false) a kept
   * save has a bin beside it, and a slot that does not play (`plays`) cannot be pressed; on "Save your game" a save
   * from a newer version cannot be pressed, since it is never written over. A damaged save says so in its own words.
   */
  let {
    row,
    main,
    saving,
    details,
  }: { row: SaveRow; main: boolean; saving: boolean; details: { label: string; shows: string }[] } = $props()
  const host = getContext<Host>('host')
  const { t, settings } = host

  const name = $derived(row.slot === 'auto' ? $t('autosave') : $t('slot', { number: row.slot }))
  const played = $derived(row.played === undefined ? undefined : playedWords(row.played))
  const cycle = $derived(
    row.plus ? (row.plus === 1 ? $t('newGamePlus') : $t('newGamePlusCount', { count: row.plus })) : '',
  )
  const about = $derived(
    [
      ...details.map((detail, i) => `${$t(detail.label)} ${row.values[i] ?? ''}`.trim()),
      ...(played ? [$t(played.word, played.inputs)] : []),
    ].join(' · '),
  )
  const shut = $derived(saving ? row.unread === true : !plays(row))
  const look = $derived(ui.save(main && !shut))
  // In the screen's own short box (16em: a game's 212 px box) the picture steps aside, so the words have the card's
  // width and a damaged card's two lines fit the list's room (step 10, card critic I1; review I2: not in a taller box).
  const box =
    'flex-none w-[clamp(4.2em,28%,160px)] aspect-video rounded-[0.5em] overflow-hidden [@container(max-height:16em)]:hidden'
  // There too a damaged card's name and words run on as one text, so its lines fit with the list's fade (review I4).
  const flow = '[@container(max-height:16em)]:block'
  const bin =
    'relative isolate flex flex-none items-center justify-center min-w-[48px] min-h-[48px] w-[2.6em] text-button-words [&>.shape_.body]:fill-button in-[.contrast-1]:[&>.shape_.body]:stroke-words in-[.contrast-1]:[&>.shape_.body]:stroke-2'
</script>

<!-- When the row is narrow (a small phone, bigger text), the picture sits above the words and the card's sides come in,
  so a name wraps only between its words (criterion 7). -->
<div class="save-row @container flex items-stretch gap-3 min-w-0">
  <!-- The card keeps its row look (which never shrinks), so its own box is what gives the bin room beside it. -->
  <div class="flex flex-auto min-w-0">
    <button
      class={[
        'item save',
        look,
        { primary: main && !shut },
        'flex-auto min-w-0 disabled:opacity-60 disabled:cursor-default @max-[17em]:px-5',
        !row.damaged && '[@container(max-height:16em)]:py-2',
      ]}
      disabled={shut}
      use:shape={{ corner: host.look.corners.button, skin: main && !shut ? 'primary' : undefined }}
      onclick={() => host.send(saving ? `save-slot-${row.slot}` : `slot-${row.slot}`)}
    >
      <span
        class="card flex w-full min-w-0 items-center gap-6 @max-[17em]:flex-col @max-[17em]:items-start @max-[17em]:gap-2"
      >
        {#if row.picture}
          <img class="picture {box} h-auto object-cover" src={row.picture} alt="" width="160" height="90" />
        {:else}
          <span class="picture empty-box {box} border-2 border-dashed border-current opacity-45" aria-hidden="true"
          ></span>
        {/if}
        <span class={['words flex flex-col min-w-0 gap-1 [overflow-wrap:anywhere]', row.damaged && flow]}>
          <span class="lbl {ui.label}">{name}</span>
          {#if row.empty}
            <small class={ui.small}>{$t('empty')}</small>
          {:else if row.unread}
            <small class={ui.small}>{$t('saveTooNew')}</small>
          {:else if row.damaged}
            <small class={ui.small}>{$t('saveDamaged')}</small>
            {#if row.earlier}<small class={ui.small}>{$t('earlierSaveKept')}</small>{/if}
          {:else}
            {#if cycle || about}<small class={ui.small}
                >{#if cycle}<strong>{cycle}</strong>{about ? ' · ' : ''}{/if}{about}</small
              >{/if}
            <small class={ui.small}>{savedWhen(row.savedAt, Date.now(), $settings.language, $t('today'))}</small>
          {/if}
        </span>
      </span>
    </button>
  </div>
  {#if !saving && !row.empty}
    <button
      class="bin {bin}"
      aria-label={$t('deleteSave', { save: name })}
      use:shape={{ corner: host.look.corners.button }}
      onclick={() => host.send(`delete-slot-${row.slot}`)}
    >
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        ><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v6" /><path
          d="M14 11v6"
        /></svg
      >
    </button>
  {/if}
</div>
