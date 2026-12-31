<script lang="ts">
  import { tradeUi } from '@automataframework/extensions/ui/trade'
  import type { TabProps } from '@automataframework/shell/kit'

  // Trade registers Shop as a screen. Give it the selected shop's id instead of the select file's id.
  const Shop = tradeUi.screens!['shop']!
  let { screen, tab, bar, short = false }: TabProps = $props()
</script>

<Shop screen={{ ...screen, type: 'shop', id: String(tab['id']) }} {short} {bar} />
