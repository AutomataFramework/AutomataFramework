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
