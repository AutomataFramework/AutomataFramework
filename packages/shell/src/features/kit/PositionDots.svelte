<script lang="ts">
  import { pips, pip } from '../theme/classes.ts'
  let { count, selected }: { count: number; selected: number } = $props()
</script>

<span class={pips} aria-hidden="true"
  >{#each { length: count }, index (index)}<span class={pip(index === selected)}></span>{/each}</span
>
