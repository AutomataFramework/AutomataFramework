<script lang="ts">
  let { id, words }: { id: string; words: string } = $props()
</script>

<span
  {id}
  class="row-note flex flex-[1_1_100%] items-start mb-3 leading-tight gap-4 text-[0.85em] font-normal text-left"
>
  <svg
    aria-hidden="true"
    width="1.05em"
    height="1.05em"
    class="flex-none mt-1"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <circle cx="12" cy="12" r="10" /><path d="M12 11v6M12 7v2" />
  </svg>
  {words}
</span>
