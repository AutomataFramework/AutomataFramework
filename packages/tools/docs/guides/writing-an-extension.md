# Writing an extension

![Two performers in the troupe example](pictures/writing-an-extension.png)

Suppose a troupe needs a command to check costume ids. Keep the game’s costume data separate
from the Node code that checks files. Start by registering a tool module in `automata.config.ts`.

```ts
import { defineTools } from '@automataframework/tools'

export default defineTools({ modules: [{ name: 'costumes' }] })
```

Add a kind for the costume file and a check that reports an unknown id with its file and a suggested
fix. Run `automata check` on a good costume and on a copy with an unknown id. Add a command only
if the author also needs to take an action, such as rebuilding a costume atlas.

[Reproduce](../guides.md#reproduce-a-picture) state [`writing-an-extension`](states.json) from [`troupe`](../../packages/examples-3d/troupe/src/main.ts)
with `automata shot --tick 0 --size computer --file writing-an-extension.png`.

## Move hair and cloth during drawing

[Cloth](../../packages/cloth/README.md) is a workspace example of a published extension. Add `"@automataframework/cloth"` to the game's `extensions` array. Its manifest points to the built game module and a separate command module. The inspector runs `cloth-chains` on an outfit, and the game reports step time and live chains through development monitors.

A drawing extension can call `setSecondaryMotion(engine, provider)` from its module's `build`. The framework calls `step` once for each drawn copy per frame. Write three floats per spring relative to its skinned rest point. The framework maps those values back to the particle rows beside flexion. Keep history on the drawn copy and discard it in `release`. Pass `null` to remove the provider.

Set `extensionTargets.web.cloth` to `"strip"` to omit the solver on web exports. A retained component such as `clothCollider` must be removed first. The value `"refuse"` stops the export while the extension is enabled.
