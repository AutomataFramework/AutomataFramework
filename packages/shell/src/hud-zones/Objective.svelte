<script lang="ts">
  import type { Snippet } from 'svelte'
  let { children, opacity }: { children: Snippet; opacity: number } = $props()
</script>

<div data-part="objective" style:opacity>{@render children()}</div>
