<script lang="ts">
  import { getHost, Face, faceOf } from '@automataframework/shell/kit'
  let { tip }: { tip: { action?: string | undefined; words: string } } = $props()
  const { device, t, controls, touchFaces } = getHost()
  const row = $derived($controls.find((one) => one.id === tip.action))
  const face = $derived(
    $device === 'touch'
      ? { word: $touchFaces[tip.action ?? ''] ?? (row ? $t(row.label) : '') }
      : faceOf(row, $device === 'pad'),
  )
  const parts = $derived($t(tip.words, { button: '\u0001' }).split('\u0001'))
  export function spoken() {
    const button = 'cap' in face ? face.cap : 'picture' in face ? $t(face.word) : face.word
    return $t(tip.words, { button })
  }
</script>

<span
  >{#each parts as part, index}{#if index}<Face {face} />{/if}{part}{/each}</span
>

<style>
  span :global(.cap) {
    display: inline-grid;
    vertical-align: middle;
  }
</style>
