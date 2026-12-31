---
name: prepare-a-sound
description: Use when a recording or exported sound needs to go into a game.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Prepare a sound

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Use `automata asset fetch <id>` with `--pick` or `automata asset generate <id>` to save a file in intake/sounds.
Save one dry event per WAV in intake/sounds at 44,100 samples a second or higher.
Choose emitter, interface or voice for mono and ambience or music for stereo.

Run `automata asset prepare <file> <id> --class <class> --origin <origin> --clearance "<dated permission>"`.
For a loop add `--loop` and listen across the join. If it clicks, try `--crossfade 50`.
Run `automata check` and keep the prepared sound, manifest and SOURCE.md together.
