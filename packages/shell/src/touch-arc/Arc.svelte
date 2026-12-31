<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import TouchControls from '../touch-controls/TouchControls.svelte'
  import type { Host } from '../host/host.ts'
  import { pxOf } from '../touch-layout/places.ts'
  import { fitWord } from '../touch-controls/word.ts'
  import { clearPlace, role, type Offer } from './roles.ts'
  import Interact from './Interact.svelte'

  let {
    quick,
    offer,
    editing = false,
    touch = true,
    keycap,
  }: {
    quick?: Snippet | undefined
    offer?: Offer | undefined
    editing?: boolean
    touch?: boolean
    keycap?: Snippet
  } = $props()
  const { touchDrawn, settings, t, touchFaces } = getContext<Host>('host')
  const jump = $derived(editing || $settings.touch.length ? -1 : $touchDrawn.findIndex((one) => one.action === 'jump'))
</script>

{#snippet label(index: number, ring: number)}
  {@const control = $touchDrawn[index]!}
  <span
    aria-hidden="true"
    use:fitWord={{
      word: $t(control.label),
      ring,
      looks: [$settings.textSize, $settings.readableFont],
      report: (face) => touchFaces.setKey(control.action, face),
    }}
  ></span>
{/snippet}

{#if touch}
  <TouchControls {editing} {clearPlace}>
    {#snippet children(attributes, pad)}
      {#if $touchDrawn[0]?.kind === 'stick'}
        <button data-part="stick" {...attributes(0)}>{@render pad(0)}</button>
      {/if}
      {#if jump >= 0 || quick || offer}
        <div data-part="arc">
          {@render quick?.()}
          {#if offer}<Interact {offer} touch />{/if}
          {#if jump >= 0}
            <button {...attributes(jump, true)} data-part="jump">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M5 15l7-7 7 7" />
              </svg>
              {@render label(jump, 56)}
            </button>
          {/if}
        </div>
      {/if}
      {#each $touchDrawn as control, index (control.action)}
        {@const slot = role(control.action, !!quick, offer)}
        {#if control.kind === 'button' && (editing || slot === 'extra' || (slot === 'jump' && jump < 0))}
          {@const px = pxOf(control)}
          <button {...attributes(index)}>
            {@render label(index, px)}
            {@render pad(index)}
          </button>
        {/if}
      {/each}
    {/snippet}
  </TouchControls>
{:else}
  {@render quick?.()}
  {#if offer}<Interact {offer} {keycap} touch={false} />{/if}
{/if}
