# A-20 · PartySocket 1.3.0

Use a plain WebSocket for the first transport. Keep the transaction queue in SyncPort.

I installed `partysocket@1.3.0` outside the workspace and ran `partysocket/ws` on Node 24 with an injected WebSocket that recorded sends. I sent `offline` before open, `online` after open, called `reconnect()`, sent `stale` during reconnect and sent `rebased` on the next open.

| maxEnqueuedMessages | Sends observed in order |
| --- | --- |
| 0 | online, rebased |
| 2 | offline, online, stale, rebased |

Zero prevents stale replay. It also drops work unless the client retains it. The wrapper still supplies retry delays, timeouts and connection events. It cannot decide which edits the server accepted, fetch a compacted snapshot or surface a rebase conflict. Those decisions govern when sending can resume. Keep the reconnect policy with the client for now. Revisit the wrapper if multiple transports need the same retry policy.

This probe exercised the wrapper’s queue and reconnect callbacks locally. It did not measure network reliability or deploy a service.
