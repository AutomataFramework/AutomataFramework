# Queue

The work list, in roadmap order. The coordinator reads it on every wake and starts the next item whose wait is met whenever a writer place is free. One line per item: what it is, its lane, what it waits on, and where it stands (waiting, building, in review, merged).

| Item | Lane | Waits on | Status |
|---|---|---|---|
| Kit v8 setup: rules, hooks, CI gate, previews | 2 | nothing | building |
| Flake: `publish` read-back times out though npm took the upload | 1 | kit v8 setup | waiting |
| Flake: `shell.spec.ts` journey stays on pause after "Go to main menu" (keys, computer profile); same cause as the `settings.spec.ts` flake | 2 | kit v8 setup | building |
| Stage 1a: move the built code onto the stack, then the splat pipeline spike | 2 | Stage 0 spike (Examples) | waiting |
| P5 on iPad and iPhone Safari, measured by the owner on the preview | 1 | Stage 1a | waiting |
| Art package: name the exact GPL source for its wasm before its first npm publish | 1 | kit v8 setup | waiting |
