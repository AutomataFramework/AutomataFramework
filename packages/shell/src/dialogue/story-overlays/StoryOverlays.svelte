<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host, View } from '../../host/host.ts'
  import DialogueBox from '../dialogue-box/DialogueBox.svelte'
  import Subtitles from '../../subtitles/Subtitles.svelte'
  let { view, under }: { view: View; under: boolean } = $props()
  const { game } = getContext<Host>('host')
  const { talk, open } = game
  const visible = $derived(!under && !$open && (view.kind === 'play' || view.kind === 'replay'))
</script>

<Subtitles {visible} />
{#if visible && $talk}
  <DialogueBox current={$talk} replay={view.kind === 'replay'} />
{/if}
