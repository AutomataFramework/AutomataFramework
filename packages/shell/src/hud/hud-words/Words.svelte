<script lang="ts">
  import { getContext, type Snippet } from 'svelte'
  import type { Hud } from '../../formats/screen-schemas.ts'
  import type { Host } from '../../host/host.ts'
  import Picture from '../../hud-bar/Picture.svelte'
  import { shape } from '../../theme/shape.ts'
  import { numberWords } from '../../words/numbers.ts'

  let {
    opacity,
    item,
    value,
    label,
    children,
  }: {
    opacity: number
    item: Extract<Hud['items'][number], { type: 'text' }>
    value: string
    label: string
    children: Snippet
  } = $props()
  const {
    t,
    settings,
    film: { saving },
    look,
  } = getContext<Host>('host')
  const warned = new Set<string>()
  const message = $derived.by(() => {
    if (!value) return ''
    const [name, gaps]: [string, Record<string, string | number>] = item.gaps ? JSON.parse(value) : [value, {}]
    if (item.choices && !item.choices.includes(name) && !warned.has(name)) {
      warned.add(name)
      console.warn(`HUD: "${name}" at ${item.shows} is outside choices.`)
    }
    for (const [key, input] of Object.entries(gaps))
      if (typeof input === 'number') gaps[key] = numberWords(input, $settings.language)
    return $t(name, gaps)
  })
  const colon = $derived(['ja', 'zh'].includes($settings.language) ? '：' : ':')
  const name = $derived(value ? label + colon + ' ' + message : '')
</script>

{#if value}
  <span
    style:opacity
    style:pointer-events={opacity ? undefined : 'none'}
    class="chip text words-chip"
    role="group"
    aria-label={name}
    use:shape={{ corner: look.corners.small }}
  >
    {@render children()}
    {#if item.icon}<Picture icon={item.icon} filled />{:else}<span>{$t(item.label)}{colon}</span>{/if}
    <b>{message}</b>
  </span>
{/if}
<span class="sr-only" role="status" aria-atomic="true">{$saving ? '' : name}</span>
