---
name: reimagine-this
description: Use when a playable scene, character, screen or sprite needs a better-looking target to build towards.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Reimagine this

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

A target is a picture of the same moment in the game, made better. It is a bar to build towards. The game never
ships it. Use this once the piece plays well. A better picture does not fix weak play.

Use it for scenes and lighting, environments, sky and water, characters and creatures, the HUD and
menus, title and cover screens, sprites, pixel art and tilesets, props, icons and effects.

1. **Capture the real game.** Run `npm run build`. For a scene or a screen, run `npm run shot -- --size computer`
   and `npm run shot -- --size phone` at the same tick. For a character, prop, sprite or icon, capture it alone on
   a plain background, from the front and at an angle, at the size it has in play.
2. **Ask for two or three targets.** Give each capture to an artist or a picture tool with the prompt
   "reimagine this". Keep the camera, framing, silhouettes, controls and clear space at the screen edge.
   Keep the player's attention on the same thing. Ask for different approaches to light, colour, materials,
   depth, lettering, spacing and finish.
3. **Throw out a target that cheats.** Reject it when any of these is true.
   - A control is under 44 px on the phone capture, or something new sits in the clear space at the edge.
   - The camera moved, a silhouette changed, or the layout no longer fits the phone.
   - Clutter hides the player, a danger or the goal.
   - It needs detail the game cannot draw at 60 frames a second, or words and art the game does not have.
4. **Lock one.** With a person here, show each capture beside its targets and let them pick. With no one to ask,
   pick the clearest one you can build and say why in a sentence. Save it as `docs/wiki/look/<surface>.png`.
   Give every locked target to step 2 for the next surface, so the scene, the hero, the HUD and the title match.
5. **Write the build list.** For each change, name the file to edit and the skill to open. Use the game's own terms
   for light colour and direction, fog, palette, materials, outlines, lettering size, spacing and motion.
   If you cannot name the file, drop the change or ask.
6. **Hand it to the gauntlet.** Make the changes, then follow `.agents/skills/run-the-gauntlet/SKILL.md` with the
   locked target as the bar. The critic gets the target and the new capture only, unnamed and in mixed order.

## Check the same move in motion

Capture the same move at three ticks before and after the changes with `npm run shot -- --tick <n>`.
Use different `--file` names for each capture so you keep both sets. Run `npm run smooth` and watch the move
on the phone. If the game looks better but plays worse, go back to step 3 and choose again.

Keep targets out of `public/`. A target is a reference and never an asset. To ship art made from one, start
again from `.agents/skills/brief-an-asset/SKILL.md`, which checks the rights.
