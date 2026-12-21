---
name: prepare-a-sound
description: Use when a recording or exported sound needs to go into a game.
---

# Prepare a sound

Save one dry event per WAV in intake/sounds at 44,100 samples a second or higher.
Choose emitter, interface or voice for mono and ambience or music for stereo.

Run `automata asset prepare <file> <id> --class <class> --origin <origin> --clearance "<dated permission>"`.
For a loop add `--loop` and listen across the join. If it clicks, try `--crossfade 50`.
Run `automata check` and keep the prepared sound, manifest and SOURCE.md together.
