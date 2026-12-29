---
name: brief-an-asset
description: Use when asking someone to make a model, reference picture, texture or sound.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Brief an asset

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Run `automata asset brief <class> <id> --subject "<description>"` with the build pack installed.
Give the maker the Markdown or JSON in intake/briefs. For a sign or voice, use the exact words
and set `--language`. For a voice, add `--manner`. Set model size in metres with `--longest`.

Check the rights before preparing. Set ORIGIN to made by hand, recorded, licensed or generated.
Set CLEARANCE to the owner's dated sentence permitting commercial use. Run both commands in the brief.
Keep the prepared files and SOURCE.md together. Leave intake and built files out of version control.
