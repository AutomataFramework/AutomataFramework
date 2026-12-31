<script lang="ts">
  import type { TabProps } from '@automataframework/shell/kit'
  let { tab }: TabProps = $props()
</script>

<div data-part="menu-body" data-tab={tab['type']}>
  <div data-part="master"></div>
  <aside data-part="detail"></aside>
</div>
